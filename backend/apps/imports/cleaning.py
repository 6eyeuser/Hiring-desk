"""Pure functions that turn a messy CSV row into a candidate record.

Each rule is a small function so it can be tested on its own. Nothing here
touches the database except through the lookups passed in by the caller.
"""

import csv
import io
import re
from decimal import Decimal, InvalidOperation

from django.core.exceptions import ValidationError
from django.core.validators import EmailValidator

HEADER_ALIASES = {
    "name": "full_name",
    "full name": "full_name",
    "full_name": "full_name",
    "candidate name": "full_name",
    "candidate_name": "full_name",
    "email": "email",
    "e-mail": "email",
    "email address": "email",
    "e-mail address": "email",
    "email_address": "email",
    "phone": "phone",
    "mobile": "phone",
    "phone no.": "phone",
    "phone no": "phone",
    "phone number": "phone",
    "mobile number": "phone",
    "location": "location",
    "city": "location",
    "job": "job",
    "role": "job",
    "position": "job",
    "job title": "job",
    "applied for": "job",
    "stage": "stage",
    "status": "stage",
    "skills": "skills",
    "key skills": "skills",
    "experience": "experience_years",
    "experience years": "experience_years",
    "exp": "experience_years",
    "notice period": "notice_period_days",
    "notice": "notice_period_days",
    "notice_period": "notice_period_days",
    "salary": "expected_salary",
    "expected salary": "expected_salary",
    "expected ctc": "expected_salary",
    "ctc": "expected_salary",
    "source": "source",
    "notes": "notes",
    "comments": "notes",
}

STAGE_ALIASES = {
    "new": "applied",
    "applied": "applied",
    "application": "applied",
    "screen": "screening",
    "screening": "screening",
    "phone screen": "screening",
    "phone screening": "screening",
    "l1 interview": "interview",
    "l2 interview": "interview",
    "final round": "interview",
    "interview": "interview",
    "technical": "interview",
    "offer": "offer",
    "offered": "offer",
    "offer extended": "offer",
    "joined": "hired",
    "hired": "hired",
    "onboarding": "hired",
    "dropped": "rejected",
    "rejected": "rejected",
    "reject": "rejected",
    "declined": "rejected",
}

SKILL_SYNONYMS = {
    "js": "javascript",
    "reactjs": "react",
    "nodejs": "node",
    "node.js": "node",
    "py": "python",
    "ml": "machine learning",
    "postgres": "postgresql",
    "k8s": "kubernetes",
}

NAME_PARTICLES = {"de", "van", "von", "bin", "al", "da", "of", "la", "del"}

EMAIL_VALIDATOR = EmailValidator()


def normalize_whitespace(value) -> str:
    if value is None:
        return ""
    return re.sub(r"\s+", " ", str(value)).strip()


def clean_name(raw) -> str:
    value = normalize_whitespace(raw)
    if not value:
        return ""
    words = []
    for index, word in enumerate(value.split(" ")):
        lowered = word.lower()
        if index > 0 and lowered in NAME_PARTICLES:
            words.append(lowered)
        elif re.fullmatch(r"[a-z]\.", lowered):
            words.append(lowered.upper())
        else:
            words.append(word[:1].upper() + word[1:].lower())
    return " ".join(words)


def clean_email(raw) -> tuple[str, str | None]:
    value = normalize_whitespace(raw).lower()
    if not value:
        return "", "Email is missing."
    try:
        EMAIL_VALIDATOR(value)
    except ValidationError:
        return "", f"'{value}' is not a valid email address."
    return value, None


def clean_phone(raw) -> tuple[str, str | None]:
    value = normalize_whitespace(raw)
    if not value:
        return "", None
    if re.fullmatch(r"\+91\d{10}", value):
        return value, None
    without_extension = re.split(r"\s*(?:x|ext\.?|extension)\s*\d+\s*$", value, flags=re.I)[0]
    digits = re.sub(r"\D", "", without_extension)
    if not digits:
        return "", f"'{value}' is not a usable phone number."
    if len(digits) == 10:
        return "+91" + digits, f"Phone '{value}' was not standardized."
    if len(digits) == 11 and digits.startswith("0"):
        return "+91" + digits[1:], f"Phone '{value}' was not standardized."
    if len(digits) == 12 and digits.startswith("91"):
        return "+" + digits, f"Phone '{value}' was not standardized."
    if without_extension.strip().startswith("+") and 8 <= len(digits) <= 15:
        return "+" + digits, f"Phone '{value}' was not standardized."
    return "", f"Could not normalize phone '{value}'."


def clean_experience(raw) -> tuple[Decimal | None, str | None]:
    value = normalize_whitespace(raw).lower()
    if value in {"", "n/a", "na", "none", "-"}:
        return None, None
    if value in {"fresher", "fresh graduate", "fresher graduate"}:
        return Decimal("0"), "Read 'fresher' as 0 years of experience."
    years_match = re.search(r"(\d+(?:\.\d+)?)\s*(?:years?|yrs?)", value)
    months_match = re.search(r"(\d+)\s*(?:months?|mos?)", value)
    if years_match or months_match:
        years = Decimal(years_match.group(1)) if years_match else Decimal("0")
        months = Decimal(months_match.group(1)) if months_match else Decimal("0")
        total = years + months / Decimal("12")
        return total.quantize(
            Decimal("0.1")
        ), f"Read '{normalize_whitespace(raw)}' as {total.quantize(Decimal('0.1'))} years."
    try:
        number = Decimal(value)
    except InvalidOperation:
        return None, f"Could not read experience '{normalize_whitespace(raw)}'."
    if number < 0 or number > 60:
        return None, f"Experience '{normalize_whitespace(raw)}' is out of range."
    return number.quantize(Decimal("0.1")), None


def clean_notice_period(raw) -> tuple[int | None, str | None]:
    value = normalize_whitespace(raw).lower()
    if value in {"", "n/a", "na", "-"}:
        return None, "Notice period is missing."
    if "serving" in value:
        return None, "Candidate is serving notice; exact days unknown."
    if value in {"immediate", "immediately", "0", "0 days"}:
        return 0, None
    months_match = re.search(r"(\d+(?:\.\d+)?)\s*(?:months?|mth|mon)", value)
    if months_match:
        days = int(Decimal(months_match.group(1)) * 30)
        return days, f"Converted '{normalize_whitespace(raw)}' to {days} days."
    days_match = re.search(r"(\d+)\s*(?:days?|dys?)", value)
    if days_match:
        return int(days_match.group(1)), None
    if re.fullmatch(r"\d+", value):
        return int(value), None
    return None, f"Could not read notice period '{normalize_whitespace(raw)}'."


def clean_salary(raw) -> tuple[int | None, str | None]:
    value = normalize_whitespace(raw).lower()
    if value in {"", "n/a", "na", "-"}:
        return None, None
    if "negotiable" in value or "not disclosed" in value:
        return None, "Salary is negotiable; left blank."
    cleaned = value.replace(",", "").replace("₹", "").replace("rs.", "").replace("rs", "").strip()
    lakh_match = re.search(r"(\d+(?:\.\d+)?)\s*(?:lpa|lakhs?|lacs?|l\b)", cleaned)
    if lakh_match:
        amount = int(Decimal(lakh_match.group(1)) * 100000)
        return amount, f"Read '{normalize_whitespace(raw)}' as {amount} per year."
    number_match = re.search(r"\d+(?:\.\d+)?", cleaned)
    if number_match:
        amount = int(Decimal(number_match.group(0)))
        if amount < 1000:
            amount *= 100000
            return amount, f"Read '{normalize_whitespace(raw)}' as {amount} per year."
        return amount, None
    return None, f"Could not read salary '{normalize_whitespace(raw)}'."


def clean_skills(raw) -> list[str]:
    value = normalize_whitespace(raw)
    if not value:
        return []
    parts = re.split(r"[;,|]", value)
    skills = []
    for part in parts:
        skill = normalize_whitespace(part).lower()
        if not skill:
            continue
        skill = SKILL_SYNONYMS.get(skill, skill)
        if skill not in skills:
            skills.append(skill)
    return skills


def clean_stage(raw) -> tuple[str, str | None]:
    value = normalize_whitespace(raw).lower()
    if not value:
        return "applied", "Stage is missing; defaulted to applied."
    stage = STAGE_ALIASES.get(value)
    if stage is None:
        return "applied", f"Unknown stage '{normalize_whitespace(raw)}'; defaulted to applied."
    if stage != value:
        return stage, f"Mapped stage '{normalize_whitespace(raw)}' to {stage}."
    return stage, None


def map_headers(fieldnames) -> dict[str, str]:
    mapping = {}
    for header in fieldnames or []:
        canonical = HEADER_ALIASES.get(normalize_whitespace(header).lower())
        if canonical:
            mapping[header] = canonical
    return mapping


def is_totals_row(row: dict) -> bool:
    values = [normalize_whitespace(v).lower() for v in row.values() if v]
    if not values:
        return True
    first = values[0]
    return first.startswith("total") or first in {"totals", "grand total"}


def read_rows(content: bytes) -> list[dict]:
    text = content.decode("utf-8-sig", errors="replace")
    reader = csv.DictReader(io.StringIO(text))
    rows = []
    for index, row in enumerate(reader, start=2):
        if is_totals_row(row):
            continue
        rows.append({"row_number": index, "raw": dict(row)})
    return rows


def clean_row(
    raw: dict, job_lookup: dict[str, int], seen_emails: set[str], existing_emails: set[str]
) -> dict:
    """Return {cleaned, issues, outcome} for one raw CSV row."""
    issues: list[dict] = []

    def note(field, problem, fix):
        issues.append({"field": field, "problem": problem, "fix": fix})

    cleaned: dict = {}
    full_name = clean_name(raw.get("full_name", ""))
    if not full_name:
        note("full_name", "Name is missing.", "Row cannot be imported.")
    cleaned["full_name"] = full_name

    email, email_problem = clean_email(raw.get("email", ""))
    if email_problem:
        note("email", email_problem, "Row cannot be imported.")
    cleaned["email"] = email

    phone, phone_problem = clean_phone(raw.get("phone", ""))
    if phone_problem:
        note("phone", phone_problem, "Phone left blank." if not phone else phone_problem)
    cleaned["phone"] = phone

    cleaned["location"] = clean_name(raw.get("location", ""))

    experience, experience_problem = clean_experience(raw.get("experience_years", ""))
    if experience_problem:
        note(
            "experience_years",
            experience_problem,
            "Experience left blank." if experience is None else str(experience),
        )
    cleaned["experience_years"] = str(experience) if experience is not None else None

    notice, notice_problem = clean_notice_period(raw.get("notice_period_days", ""))
    if notice_problem:
        note(
            "notice_period_days",
            notice_problem,
            "Notice period left blank." if notice is None else str(notice),
        )
    cleaned["notice_period_days"] = notice

    salary, salary_problem = clean_salary(raw.get("expected_salary", ""))
    if salary_problem:
        note(
            "expected_salary",
            salary_problem,
            "Salary left blank." if salary is None else str(salary),
        )
    cleaned["expected_salary"] = salary

    skills = clean_skills(raw.get("skills", ""))
    raw_skills = normalize_whitespace(raw.get("skills", ""))
    if raw_skills and skills != [
        s.strip().lower() for s in re.split(r"[;,|]", raw_skills) if s.strip()
    ]:
        note(
            "skills",
            f"Skills '{raw_skills}' were not in a consistent format.",
            "Split, lowercased and deduplicated.",
        )
    cleaned["skills"] = skills

    stage, stage_problem = clean_stage(raw.get("stage", ""))
    if stage_problem:
        note("stage", stage_problem, f"Stage set to {stage}.")
    cleaned["stage"] = stage

    job_title = normalize_whitespace(raw.get("job", ""))
    job_id = job_lookup.get(job_title.lower()) if job_title else None
    if job_title and job_id is None:
        note("job", f"No job matches '{job_title}'.", "Job left empty.")
    cleaned["job_id"] = job_id

    cleaned["source"] = normalize_whitespace(raw.get("source", ""))
    cleaned["notes"] = normalize_whitespace(raw.get("notes", ""))

    if not full_name or not email:
        return {"cleaned": cleaned, "issues": issues, "outcome": "rejected"}
    if email in seen_emails or email in existing_emails:
        return {"cleaned": cleaned, "issues": issues, "outcome": "duplicate"}
    return {"cleaned": cleaned, "issues": issues, "outcome": "fixed" if issues else "clean"}

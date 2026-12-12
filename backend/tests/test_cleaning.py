from decimal import Decimal
from pathlib import Path

import pytest

from apps.imports import cleaning


@pytest.mark.parametrize(
    "raw,expected",
    [
        ("  rAHUL sharma ", "Rahul Sharma"),
        ("ananya iyer", "Ananya Iyer"),
        ("j. r. r. tolkien", "J. R. R. Tolkien"),
        ("ludwig van beethoven", "Ludwig van Beethoven"),
        ("", ""),
    ],
)
def test_clean_name(raw, expected):
    assert cleaning.clean_name(raw) == expected


@pytest.mark.parametrize(
    "raw,value,error",
    [
        ("  RAHUL@Example.com ", "rahul@example.com", None),
        ("rahul@@gmail", "", "not a valid email"),
        ("tanvi.shah@gmail", "", "not a valid email"),
        ("", "", "missing"),
    ],
)
def test_clean_email(raw, value, error):
    cleaned, problem = cleaning.clean_email(raw)
    assert cleaned == value
    assert (error is None and problem is None) or (problem and error in problem)


@pytest.mark.parametrize(
    "raw,expected",
    [
        ("98765 43210", "+919876543210"),
        ("+91-98765-43210", "+919876543210"),
        ("(098) 765 43210", "+919876543210"),
        ("9876543210x12", "+919876543210"),
        ("+919876543210", "+919876543210"),
        ("+1 415 555 0100", "+14155550100"),
        ("not a number", ""),
    ],
)
def test_clean_phone(raw, expected):
    cleaned, _ = cleaning.clean_phone(raw)
    assert cleaned == expected


@pytest.mark.parametrize(
    "raw,expected",
    [
        ("3 yrs", Decimal("3.0")),
        ("3.5", Decimal("3.5")),
        ("2 years 6 months", Decimal("2.5")),
        ("fresher", Decimal("0.0")),
        ("N/A", None),
        ("2023-05-01", None),
    ],
)
def test_clean_experience(raw, expected):
    assert cleaning.clean_experience(raw)[0] == expected


@pytest.mark.parametrize(
    "raw,expected",
    [
        ("30 days", 30),
        ("2 months", 60),
        ("immediate", 0),
        ("60", 60),
        ("1 mth", 30),
        ("serving notice", None),
        ("", None),
    ],
)
def test_clean_notice_period(raw, expected):
    assert cleaning.clean_notice_period(raw)[0] == expected


@pytest.mark.parametrize(
    "raw,expected",
    [
        ("12 LPA", 1200000),
        ("1,200,000", 1200000),
        ("₹9.5L", 950000),
        ("9.5 lakh", 950000),
        ("negotiable", None),
        ("N/A", None),
    ],
)
def test_clean_salary(raw, expected):
    assert cleaning.clean_salary(raw)[0] == expected


@pytest.mark.parametrize(
    "raw,expected",
    [
        ("python;django", ["python", "django"]),
        ("Python, Django , REST", ["python", "django", "rest"]),
        ("python | sql", ["python", "sql"]),
        ("js;reactjs", ["javascript", "react"]),
        ("python,python", ["python"]),
        ("", []),
    ],
)
def test_clean_skills(raw, expected):
    assert cleaning.clean_skills(raw) == expected


@pytest.mark.parametrize(
    "raw,expected",
    [
        ("new", "applied"),
        ("phone screen", "screening"),
        ("L1 interview", "interview"),
        ("final round", "interview"),
        ("offered", "offer"),
        ("joined", "hired"),
        ("dropped", "rejected"),
        ("Rejected", "rejected"),
        ("", "applied"),
        ("selected", "applied"),
    ],
)
def test_clean_stage(raw, expected):
    assert cleaning.clean_stage(raw)[0] == expected


def test_header_aliases():
    mapping = cleaning.map_headers(["Full Name", "E-mail", "Mobile", "Notice Period"])
    assert mapping == {
        "Full Name": "full_name",
        "E-mail": "email",
        "Mobile": "phone",
        "Notice Period": "notice_period_days",
    }


def test_full_sample_counts(db):
    from apps.hiring.models import Job

    Job.objects.create(
        title="Senior Backend Engineer", department="Engineering", location="Bengaluru"
    )
    Job.objects.create(title="Frontend Engineer", department="Engineering", location="Pune")
    Job.objects.create(title="Product Designer", department="Design", location="Mumbai")
    Job.objects.create(title="Data Analyst", department="Analytics", location="Hyderabad")
    Job.objects.create(title="Engineering Manager", department="Engineering", location="Bengaluru")
    Job.objects.create(title="HR Business Partner", department="People", location="Delhi")

    path = Path(__file__).resolve().parents[2] / "sample-data" / "messy_candidates.csv"
    rows = cleaning.read_rows(path.read_bytes())
    assert len(rows) == 59
    jobs = {job.title.lower(): job.id for job in Job.objects.all()}
    seen: set[str] = set()
    counts = {"clean": 0, "fixed": 0, "rejected": 0, "duplicate": 0}
    for row in rows:
        mapping = cleaning.map_headers(row["raw"].keys())
        canonical = {}
        for key, value in row["raw"].items():
            field = mapping.get(key, key)
            if field in canonical and cleaning.normalize_whitespace(canonical[field]):
                continue
            canonical[field] = value
        result = cleaning.clean_row(canonical, jobs, seen, set())
        if result["cleaned"].get("email"):
            seen.add(result["cleaned"]["email"])
        counts[result["outcome"]] += 1
    assert counts == {"clean": 2, "fixed": 48, "rejected": 4, "duplicate": 5}

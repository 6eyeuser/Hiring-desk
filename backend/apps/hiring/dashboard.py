from datetime import timedelta

from django.db.models import Count, Max, Q
from django.utils import timezone

from apps.hiring.models import AuditLog, Candidate, Job
from apps.imports.models import ImportBatch

STAGE_LABELS = dict(Candidate.Stage.choices)
JOB_STATUS_LABELS = dict(Job.Status.choices)
FIELD_LABELS = {
    "full_name": "name",
    "email": "email",
    "phone": "phone number",
    "location": "location",
    "job_id": "job",
    "stage": "stage",
    "skills": "skills",
    "experience_years": "experience",
    "notice_period_days": "notice period",
    "expected_salary": "expected salary",
    "source": "source",
    "notes": "notes",
}
CANDIDATE_FIELDS = [
    "full_name",
    "email",
    "phone",
    "location",
    "job_id",
    "stage",
    "skills",
    "experience_years",
    "notice_period_days",
    "expected_salary",
    "source",
    "notes",
]
STALE_AFTER_DAYS = 14


def _stage_label(value):
    if not value:
        return "another stage"
    return STAGE_LABELS.get(value, str(value).replace("_", " ").title())


def _format_value(value):
    if isinstance(value, list):
        return ", ".join(str(item) for item in value)
    return str(value)


def summarize_activity(entry):
    actor = entry.actor.full_name if entry.actor_id and entry.actor else "Someone"
    before = entry.before or {}
    after = entry.after or {}
    name = after.get("full_name") or before.get("full_name") or "the candidate"
    title = after.get("title") or before.get("title") or "the job"

    if entry.action == "candidate.stage_change":
        sentence = (
            f"{actor} moved {name} from {_stage_label(before.get('stage'))} "
            f"to {_stage_label(after.get('stage'))}"
        )
    elif entry.action == "candidate.create":
        sentence = f"{actor} added {name} to {_stage_label(after.get('stage'))}"
    elif entry.action == "candidate.update":
        changed = [field for field in CANDIDATE_FIELDS if before.get(field) != after.get(field)]
        if changed == ["notice_period_days"]:
            days = after.get("notice_period_days")
            sentence = f"{actor} updated the notice period for {name} to {days} days"
        elif len(changed) == 1:
            field = changed[0]
            sentence = f"{actor} updated the {FIELD_LABELS.get(field, field)} for {name}"
            value = after.get(field)
            if field != "notes" and value not in (None, "", []):
                sentence += f" to {_format_value(value)}"
        else:
            sentence = f"{actor} updated {name}"
    elif entry.action == "candidate.delete":
        sentence = f"{actor} removed {name}"
    elif entry.action == "job.create":
        sentence = f"{actor} created the {title} job"
    elif entry.action == "job.update":
        if before.get("status") != after.get("status"):
            status = JOB_STATUS_LABELS.get(after.get("status"), after.get("status") or "")
            sentence = f"{actor} changed the {title} job to {status}"
        else:
            sentence = f"{actor} updated the {title} job"
    elif entry.action == "job.delete":
        sentence = f"{actor} removed the {title} job"
    else:
        entity = entry.entity_type.replace("_", " ")
        sentence = f"{actor} updated {entity} #{entry.entity_id}"

    if entry.via == AuditLog.Via.ASSISTANT:
        sentence += " after approving an assistant proposal"
    return sentence


def _recent_activity(limit=5):
    entries = AuditLog.objects.select_related("actor")[:limit]
    return [
        {
            "id": entry.id,
            "summary": summarize_activity(entry),
            "actor_name": entry.actor.full_name if entry.actor_id and entry.actor else "",
            "entity_type": entry.entity_type,
            "entity_id": entry.entity_id,
            "via": entry.via,
            "created_at": entry.created_at,
        }
        for entry in entries
    ]


def _recent_imports(user, limit=3):
    if user.role == "viewer":
        return []
    batches = ImportBatch.objects.all()
    if user.role != "admin":
        batches = batches.filter(uploaded_by=user)
    return [
        {
            "id": batch.id,
            "filename": batch.filename,
            "status": batch.status,
            "created_at": batch.created_at,
        }
        for batch in batches[:limit]
    ]


def build_summary(user):
    now = timezone.now()
    stale_before = now - timedelta(days=STALE_AFTER_DAYS)
    stage_counts = {
        row["stage"]: row["count"]
        for row in Candidate.objects.values("stage").annotate(count=Count("id"))
    }
    active = Candidate.objects.exclude(stage__in=[Candidate.Stage.HIRED, Candidate.Stage.REJECTED])
    notice = active.filter(notice_period_days__isnull=False)
    immediate = notice.filter(notice_period_days=0).count()
    within_15 = notice.filter(notice_period_days__gte=1, notice_period_days__lte=15).count()
    within_30 = notice.filter(notice_period_days__gte=16, notice_period_days__lte=30).count()
    stale = (
        active.annotate(last_move=Max("stage_events__created_at"))
        .filter(
            Q(last_move__lt=stale_before) | Q(last_move__isnull=True, created_at__lt=stale_before)
        )
        .count()
    )
    return {
        "total_candidates": Candidate.objects.count(),
        "open_jobs": Job.objects.filter(status=Job.Status.OPEN).count(),
        "stage_counts": {stage: stage_counts.get(stage, 0) for stage, _ in Candidate.Stage.choices},
        "joinable_buckets": {
            "immediate": immediate,
            "within_15": within_15,
            "within_30": within_30,
        },
        "joinable_total": immediate + within_15 + within_30,
        "stale_count": stale,
        "recent_activity": _recent_activity(),
        "recent_imports": _recent_imports(user),
    }

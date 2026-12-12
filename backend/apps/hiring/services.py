"""All writes to hiring data go through this module.

Views, the assistant approval endpoint, and the CSV commit share these
functions so stage events and audit entries can never drift apart.
"""

from django.db import transaction

from apps.hiring.models import AuditLog, Candidate, Job, StageEvent


def _snapshot(instance, fields):
    data = {}
    for field in fields:
        value = getattr(instance, field)
        if hasattr(value, "isoformat"):
            value = value.isoformat()
        elif hasattr(value, "as_tuple"):
            value = str(value)
        data[field] = value
    return data


JOB_FIELDS = [
    "title",
    "department",
    "location",
    "employment_type",
    "description",
    "required_skills",
    "openings",
    "status",
    "owner_id",
]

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


def log_audit(actor, action, entity_type, entity_id, before, after, via=AuditLog.Via.MANUAL):
    return AuditLog.objects.create(
        actor=actor,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        before=before,
        after=after,
        via=via,
    )


@transaction.atomic
def create_job(actor, data, via=AuditLog.Via.MANUAL):
    job = Job.objects.create(**data)
    log_audit(actor, "job.create", "job", job.id, None, _snapshot(job, JOB_FIELDS), via)
    return job


@transaction.atomic
def update_job(actor, job, data, via=AuditLog.Via.MANUAL):
    before = _snapshot(job, JOB_FIELDS)
    for key, value in data.items():
        setattr(job, key, value)
    job.save()
    log_audit(actor, "job.update", "job", job.id, before, _snapshot(job, JOB_FIELDS), via)
    return job


@transaction.atomic
def delete_job(actor, job, via=AuditLog.Via.MANUAL):
    before = _snapshot(job, JOB_FIELDS)
    job_id = job.id
    job.delete()
    log_audit(actor, "job.delete", "job", job_id, before, None, via)


@transaction.atomic
def create_candidate(actor, data, via=AuditLog.Via.MANUAL, stage=None):
    payload = dict(data)
    if stage:
        payload["stage"] = stage
    candidate = Candidate.objects.create(**payload)
    log_audit(
        actor,
        "candidate.create",
        "candidate",
        candidate.id,
        None,
        _snapshot(candidate, CANDIDATE_FIELDS),
        via,
    )
    return candidate


@transaction.atomic
def update_candidate(actor, candidate, data, via=AuditLog.Via.MANUAL):
    before = _snapshot(candidate, CANDIDATE_FIELDS)
    for key, value in data.items():
        setattr(candidate, key, value)
    candidate.save()
    log_audit(
        actor,
        "candidate.update",
        "candidate",
        candidate.id,
        before,
        _snapshot(candidate, CANDIDATE_FIELDS),
        via,
    )
    return candidate


@transaction.atomic
def move_candidate_stage(candidate, to_stage, actor, via=AuditLog.Via.MANUAL, expected_from=None):
    if expected_from is not None and candidate.stage != expected_from:
        raise ValueError(f"The candidate is now in {candidate.stage}, not {expected_from}.")
    before = _snapshot(candidate, CANDIDATE_FIELDS)
    if candidate.stage == to_stage:
        return candidate
    from_stage = candidate.stage
    candidate.stage = to_stage
    candidate.save()
    StageEvent.objects.create(
        candidate=candidate,
        from_stage=from_stage,
        to_stage=to_stage,
        changed_by=actor,
        via=via,
    )
    log_audit(
        actor,
        "candidate.stage_change",
        "candidate",
        candidate.id,
        {**before, "stage": from_stage},
        _snapshot(candidate, CANDIDATE_FIELDS),
        via,
    )
    return candidate


@transaction.atomic
def delete_candidate(actor, candidate, via=AuditLog.Via.MANUAL):
    before = _snapshot(candidate, CANDIDATE_FIELDS)
    candidate_id = candidate.id
    candidate.delete()
    log_audit(actor, "candidate.delete", "candidate", candidate_id, before, None, via)

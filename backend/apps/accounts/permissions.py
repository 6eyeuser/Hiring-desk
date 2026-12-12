"""Single source of truth for who may do what.

Every view, the assistant proposal layer, and the approval endpoint call
``can()``. Adding an action here and nowhere else keeps the rules auditable.
"""

from apps.accounts.models import User

ADMIN = User.Role.ADMIN
RECRUITER = User.Role.RECRUITER
VIEWER = User.Role.VIEWER

READ_ACTIONS = {
    "job.read",
    "candidate.read",
    "pipeline.read",
    "dashboard.read",
    "import.read",
    "document.read",
    "assistant.ask",
}
ADMIN_ONLY_ACTIONS = {
    "job.delete",
    "candidate.delete",
    "document.upload",
    "document.delete",
    "audit.read",
    "user.manage",
}


def _owns_job(user, job):
    return job is not None and job.owner_id == user.id


def _can_modify_candidate(user, candidate):
    if user.role == ADMIN:
        return True
    if user.role != RECRUITER:
        return False
    if candidate.job_id is None:
        return True
    return _owns_job(user, candidate.job)


def _can_modify_job(user, job):
    if user.role == ADMIN:
        return True
    if user.role != RECRUITER:
        return False
    return job.owner_id is None or job.owner_id == user.id


def can(user, action: str, obj=None) -> bool:
    """Return whether ``user`` may perform ``action``, optionally on ``obj``."""
    if user is None or not user.is_authenticated or not user.is_active:
        return False
    if user.role == ADMIN:
        return True
    if action in READ_ACTIONS:
        return True
    if action in ADMIN_ONLY_ACTIONS:
        return False
    if action in ("job.create",):
        return user.role == RECRUITER
    if action in ("candidate.create", "import.create"):
        return user.role == RECRUITER
    if action in ("job.update",):
        if user.role != RECRUITER:
            return False
        return obj is None or _can_modify_job(user, obj)
    if action in ("candidate.update", "candidate.move_stage"):
        if user.role != RECRUITER:
            return False
        return obj is None or _can_modify_candidate(user, obj)
    return False


def permission_map(user) -> dict[str, bool]:
    """Action flags the frontend uses to show or hide controls."""
    actions = [
        "job.read",
        "job.create",
        "job.update",
        "job.delete",
        "candidate.read",
        "candidate.create",
        "candidate.update",
        "candidate.move_stage",
        "candidate.delete",
        "import.create",
        "document.read",
        "document.upload",
        "document.delete",
        "assistant.ask",
        "audit.read",
        "user.manage",
    ]
    return {action: can(user, action) for action in actions}

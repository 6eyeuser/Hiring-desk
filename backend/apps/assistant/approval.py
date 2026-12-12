"""Approve or reject a pending action, with fresh permission and state checks."""

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied, ValidationError

from apps.accounts.permissions import can
from apps.assistant.models import PendingAction
from apps.hiring import services
from apps.hiring.models import AuditLog, Candidate, Job
from apps.hiring.serializers import CandidateSerializer, JobSerializer


class ExpiredAction(Exception):
    pass


def _load_action(action_id):
    return PendingAction.objects.select_for_update().filter(id=action_id).first()


def _expire(action_id):
    PendingAction.objects.filter(id=action_id).update(
        status=PendingAction.Status.EXPIRED, decided_at=timezone.now()
    )


def approve(action_id, user):
    """Approve one proposal.

    State checks run before the write transaction so a rejected attempt can
    still mark the action expired or failed without that write rolling back.
    """
    action = PendingAction.objects.filter(id=action_id).first()
    if action is None:
        raise ValidationError({"detail": "Action not found."})
    if action.user_id != user.id:
        raise PermissionDenied("This proposal belongs to another user.")
    if action.status == PendingAction.Status.APPROVED:
        return action
    if action.status != PendingAction.Status.PENDING:
        raise ValidationError({"detail": f"This action is {action.status} and cannot be approved."})
    if action.expires_at < timezone.now():
        _expire(action_id)
        raise ValidationError(
            {"detail": "This proposal has expired. Ask the assistant for a new one."}
        )

    try:
        return _perform(action_id, user)
    except ExpiredAction:
        _expire(action_id)
        raise ValidationError(
            {"detail": "This proposal has expired. Ask the assistant for a new one."}
        ) from None
    except (ValidationError, PermissionDenied, ValueError) as error:
        PendingAction.objects.filter(id=action_id).update(
            status=PendingAction.Status.FAILED, decided_at=timezone.now()
        )
        if isinstance(error, ValueError):
            raise ValidationError({"detail": str(error)}) from None
        raise


@transaction.atomic
def _perform(action_id, user):
    action = _load_action(action_id)
    if action is None:
        raise ValidationError({"detail": "Action not found."})
    if action.status == PendingAction.Status.APPROVED:
        return action
    if action.status != PendingAction.Status.PENDING:
        raise ValidationError({"detail": f"This action is {action.status} and cannot be approved."})
    if action.expires_at < timezone.now():
        raise ExpiredAction()

    payload = action.payload
    try:
        if action.kind == PendingAction.Kind.MOVE_CANDIDATE_STAGE:
            candidate = Candidate.objects.select_for_update().filter(id=action.target_id).first()
            if candidate is None:
                raise ValidationError({"detail": "The candidate no longer exists."})
            if not can(user, "candidate.move_stage", candidate):
                raise PermissionDenied("Your role can no longer make this change.")
            candidate = services.move_candidate_stage(
                candidate,
                payload["to_stage"],
                user,
                via=AuditLog.Via.ASSISTANT,
                expected_from=payload.get("from_stage"),
            )
            result = CandidateSerializer(candidate).data
        elif action.kind == PendingAction.Kind.UPDATE_CANDIDATE_FIELD:
            candidate = Candidate.objects.select_for_update().filter(id=action.target_id).first()
            if candidate is None:
                raise ValidationError({"detail": "The candidate no longer exists."})
            if not can(user, "candidate.update", candidate):
                raise PermissionDenied("Your role can no longer make this change.")
            field = payload["field"]
            if field not in {
                "phone",
                "location",
                "notice_period_days",
                "expected_salary",
                "skills",
            }:
                raise ValidationError({"detail": "That field cannot be changed by the assistant."})
            candidate = services.update_candidate(
                user, candidate, {field: payload["value"]}, via=AuditLog.Via.ASSISTANT
            )
            result = CandidateSerializer(candidate).data
        elif action.kind == PendingAction.Kind.ADD_CANDIDATE_NOTE:
            candidate = Candidate.objects.select_for_update().filter(id=action.target_id).first()
            if candidate is None:
                raise ValidationError({"detail": "The candidate no longer exists."})
            if not can(user, "candidate.update", candidate):
                raise PermissionDenied("Your role can no longer make this change.")
            note = payload["note"]
            updated_notes = f"{candidate.notes}\n{note}".strip() if candidate.notes else note
            candidate = services.update_candidate(
                user, candidate, {"notes": updated_notes}, via=AuditLog.Via.ASSISTANT
            )
            result = CandidateSerializer(candidate).data
        elif action.kind == PendingAction.Kind.SET_JOB_STATUS:
            job = Job.objects.select_for_update().filter(id=action.target_id).first()
            if job is None:
                raise ValidationError({"detail": "The job no longer exists."})
            if not can(user, "job.update", job):
                raise PermissionDenied("Your role can no longer make this change.")
            job = services.update_job(
                user, job, {"status": payload["status"]}, via=AuditLog.Via.ASSISTANT
            )
            result = JobSerializer(job).data
        else:
            raise ValidationError({"detail": "Unknown action kind."})
    except (ValidationError, PermissionDenied):
        action.status = PendingAction.Status.FAILED
        action.decided_at = timezone.now()
        action.save()
        raise

    action.status = PendingAction.Status.APPROVED
    action.decided_at = timezone.now()
    action.result = result
    action.save()
    return action


@transaction.atomic
def reject(action_id, user):
    action = _load_action(action_id)
    if action is None:
        raise ValidationError({"detail": "Action not found."})
    if action.user_id != user.id:
        raise PermissionDenied("This proposal belongs to another user.")
    if action.status != PendingAction.Status.PENDING:
        raise ValidationError({"detail": f"This action is {action.status} and cannot be rejected."})
    action.status = PendingAction.Status.REJECTED
    action.decided_at = timezone.now()
    action.save()
    return action

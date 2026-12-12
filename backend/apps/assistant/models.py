from datetime import timedelta

from django.conf import settings
from django.db import models
from django.utils import timezone


def default_expiry():
    return timezone.now() + timedelta(minutes=15)


class Conversation(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="conversations"
    )
    title = models.CharField(max_length=200, default="New conversation")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return self.title


class PendingAction(models.Model):
    class Kind(models.TextChoices):
        MOVE_CANDIDATE_STAGE = "move_candidate_stage", "Move candidate stage"
        UPDATE_CANDIDATE_FIELD = "update_candidate_field", "Update candidate field"
        ADD_CANDIDATE_NOTE = "add_candidate_note", "Add candidate note"
        SET_JOB_STATUS = "set_job_status", "Set job status"

    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"
        EXPIRED = "expired", "Expired"
        FAILED = "failed", "Failed"

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    conversation = models.ForeignKey(Conversation, on_delete=models.CASCADE, related_name="actions")
    kind = models.CharField(max_length=40, choices=Kind.choices)
    target_type = models.CharField(max_length=40)
    target_id = models.IntegerField()
    payload = models.JSONField(default=dict)
    summary = models.CharField(max_length=240)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    expires_at = models.DateTimeField(default=default_expiry)
    decided_at = models.DateTimeField(null=True, blank=True)
    result = models.JSONField(null=True, blank=True)

    class Meta:
        ordering = ["-id"]

    def __str__(self):
        return self.summary


class Message(models.Model):
    class Role(models.TextChoices):
        USER = "user", "User"
        ASSISTANT = "assistant", "Assistant"
        TOOL = "tool", "Tool"

    conversation = models.ForeignKey(
        Conversation, on_delete=models.CASCADE, related_name="messages"
    )
    role = models.CharField(max_length=20, choices=Role.choices)
    content = models.TextField(blank=True)
    citations = models.JSONField(default=list, blank=True)
    tool_trace = models.JSONField(default=list, blank=True)
    action_ids = models.JSONField(default=list, blank=True)
    pending_action = models.ForeignKey(
        PendingAction, null=True, blank=True, on_delete=models.SET_NULL, related_name="messages"
    )
    known = models.BooleanField(default=True)
    missing_info = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at"]

    def __str__(self):
        return f"{self.role}: {self.content[:40]}"

from django.contrib import admin

from apps.hiring.models import AuditLog, Candidate, Job, StageEvent


@admin.register(Job)
class JobAdmin(admin.ModelAdmin):
    list_display = ["title", "department", "status", "owner", "openings"]
    list_filter = ["status", "department"]
    search_fields = ["title"]


@admin.register(Candidate)
class CandidateAdmin(admin.ModelAdmin):
    list_display = ["full_name", "email", "job", "stage", "notice_period_days"]
    list_filter = ["stage", "job"]
    search_fields = ["full_name", "email"]


@admin.register(StageEvent)
class StageEventAdmin(admin.ModelAdmin):
    list_display = ["candidate", "from_stage", "to_stage", "changed_by", "via", "created_at"]


@admin.register(AuditLog)
class AuditLogAdmin(admin.ModelAdmin):
    list_display = ["action", "entity_type", "entity_id", "actor", "via", "created_at"]
    list_filter = ["action", "via"]

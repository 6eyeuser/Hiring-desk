from rest_framework import serializers

from apps.hiring.models import AuditLog, Candidate, Job, StageEvent


class JobSerializer(serializers.ModelSerializer):
    owner_name = serializers.CharField(source="owner.full_name", read_only=True, default="")
    candidate_count = serializers.IntegerField(source="candidates.count", read_only=True)

    class Meta:
        model = Job
        fields = [
            "id",
            "title",
            "department",
            "location",
            "employment_type",
            "description",
            "required_skills",
            "openings",
            "status",
            "owner",
            "owner_name",
            "candidate_count",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]


class CandidateSerializer(serializers.ModelSerializer):
    job_title = serializers.CharField(source="job.title", read_only=True, default="")
    stage_display = serializers.CharField(source="get_stage_display", read_only=True)

    class Meta:
        model = Candidate
        fields = [
            "id",
            "full_name",
            "email",
            "phone",
            "location",
            "job",
            "job_title",
            "stage",
            "stage_display",
            "skills",
            "experience_years",
            "notice_period_days",
            "expected_salary",
            "source",
            "notes",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    def validate_email(self, value):
        return value.strip().lower()

    def validate(self, attrs):
        email = attrs.get("email", getattr(self.instance, "email", None))
        if email:
            qs = Candidate.objects.filter(email__iexact=email)
            if self.instance:
                qs = qs.exclude(pk=self.instance.pk)
            if qs.exists():
                raise serializers.ValidationError(
                    {"email": "A candidate with that email already exists."}
                )
        return attrs


class StageEventSerializer(serializers.ModelSerializer):
    changed_by_name = serializers.CharField(
        source="changed_by.full_name", read_only=True, default=""
    )

    class Meta:
        model = StageEvent
        fields = [
            "id",
            "candidate",
            "from_stage",
            "to_stage",
            "changed_by",
            "changed_by_name",
            "via",
            "created_at",
        ]


class AuditLogSerializer(serializers.ModelSerializer):
    actor_name = serializers.CharField(source="actor.full_name", read_only=True, default="")

    class Meta:
        model = AuditLog
        fields = [
            "id",
            "actor",
            "actor_name",
            "action",
            "entity_type",
            "entity_id",
            "before",
            "after",
            "via",
            "created_at",
        ]

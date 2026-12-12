from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import can
from apps.hiring import services
from apps.hiring.dashboard import build_summary
from apps.hiring.filters import AuditFilter, CandidateFilter, JobFilter
from apps.hiring.models import AuditLog, Candidate, Job
from apps.hiring.serializers import (
    AuditLogSerializer,
    CandidateSerializer,
    JobSerializer,
    StageEventSerializer,
)


def require(user, action_name, obj=None):
    if not can(user, action_name, obj):
        raise PermissionDenied("Your role does not allow that action.")


class JobViewSet(viewsets.ModelViewSet):
    serializer_class = JobSerializer
    queryset = Job.objects.select_related("owner").all()
    filterset_class = JobFilter
    search_fields = ["title", "department", "location"]
    ordering_fields = ["created_at", "title", "status"]

    def create(self, request, *args, **kwargs):
        require(request.user, "job.create")
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = dict(serializer.validated_data)
        if not data.get("owner"):
            data["owner"] = request.user
        job = services.create_job(request.user, data)
        return Response(self.get_serializer(job).data, status=status.HTTP_201_CREATED)

    def update(self, request, *args, **kwargs):
        job = self.get_object()
        require(request.user, "job.update", job)
        serializer = self.get_serializer(job, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        job = services.update_job(request.user, job, dict(serializer.validated_data))
        return Response(self.get_serializer(job).data)

    def destroy(self, request, *args, **kwargs):
        job = self.get_object()
        require(request.user, "job.delete", job)
        services.delete_job(request.user, job)
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=["get"])
    def pipeline(self, request, pk=None):
        job = self.get_object()
        require(request.user, "pipeline.read")
        candidates = job.candidates.all()
        groups = {stage: [] for stage, _ in Candidate.Stage.choices}
        for candidate in candidates:
            groups[candidate.stage].append(CandidateSerializer(candidate).data)
        return Response({"job": JobSerializer(job).data, "stages": groups})


class CandidateViewSet(viewsets.ModelViewSet):
    serializer_class = CandidateSerializer
    queryset = Candidate.objects.select_related("job").all()
    filterset_class = CandidateFilter
    search_fields = ["full_name", "email"]
    ordering_fields = [
        "created_at",
        "updated_at",
        "full_name",
        "notice_period_days",
        "experience_years",
    ]

    def create(self, request, *args, **kwargs):
        require(request.user, "candidate.create")
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        candidate = services.create_candidate(request.user, dict(serializer.validated_data))
        return Response(self.get_serializer(candidate).data, status=status.HTTP_201_CREATED)

    def update(self, request, *args, **kwargs):
        candidate = self.get_object()
        require(request.user, "candidate.update", candidate)
        serializer = self.get_serializer(candidate, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        candidate = services.update_candidate(
            request.user, candidate, dict(serializer.validated_data)
        )
        return Response(self.get_serializer(candidate).data)

    def destroy(self, request, *args, **kwargs):
        candidate = self.get_object()
        require(request.user, "candidate.delete", candidate)
        services.delete_candidate(request.user, candidate)
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=["post"])
    def move(self, request, pk=None):
        candidate = self.get_object()
        require(request.user, "candidate.move_stage", candidate)
        to_stage = request.data.get("to_stage")
        if to_stage not in Candidate.Stage.values:
            raise ValidationError({"to_stage": "Choose a valid stage."})
        if candidate.stage == to_stage:
            return Response(self.get_serializer(candidate).data)
        candidate = services.move_candidate_stage(
            candidate, to_stage, request.user, expected_from=candidate.stage
        )
        return Response(self.get_serializer(candidate).data)

    @action(detail=True, methods=["get"])
    def history(self, request, pk=None):
        candidate = self.get_object()
        require(request.user, "candidate.read")
        events = candidate.stage_events.select_related("changed_by").all()
        return Response(StageEventSerializer(events, many=True).data)


class DashboardSummaryView(APIView):
    def get(self, request):
        require(request.user, "dashboard.read")
        return Response(build_summary(request.user))


class PipelineView(APIView):
    def get(self, request):
        require(request.user, "pipeline.read")
        candidates = Candidate.objects.select_related("job").all()
        job_id = request.query_params.get("job")
        if job_id:
            if not job_id.isdigit():
                raise ValidationError({"job": "Choose a valid job."})
            candidates = candidates.filter(job_id=int(job_id))
        stages = []
        for key, label in Candidate.Stage.choices:
            stage_candidates = candidates.filter(stage=key)
            count = stage_candidates.count()
            stages.append(
                {
                    "key": key,
                    "label": label,
                    "count": count,
                    "candidates": [
                        {
                            "id": candidate.id,
                            "full_name": candidate.full_name,
                            "job_title": candidate.job.title if candidate.job else "",
                            "skills": (candidate.skills or [])[:3],
                            "notice_period_days": candidate.notice_period_days,
                            "updated_at": candidate.updated_at,
                        }
                        for candidate in stage_candidates[:50]
                    ],
                    "has_more": count > 50,
                }
            )
        return Response({"stages": stages})


class AuditLogViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = AuditLogSerializer
    queryset = AuditLog.objects.select_related("actor").all()
    filterset_class = AuditFilter

    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)
        require(request.user, "audit.read")

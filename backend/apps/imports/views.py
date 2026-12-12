import csv
import io
from decimal import Decimal

from django.db import transaction
from django.http import HttpResponse
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response

from apps.accounts.permissions import can
from apps.hiring import services
from apps.hiring.models import AuditLog, Candidate, Job, StageEvent
from apps.imports import cleaning
from apps.imports.models import ImportBatch, ImportRow
from apps.imports.serializers import ImportBatchSerializer, ImportRowSerializer


def require_import(user):
    if not can(user, "import.create"):
        raise PermissionDenied("Your role cannot import candidates.")


class ImportBatchViewSet(viewsets.GenericViewSet):
    queryset = ImportBatch.objects.all()
    serializer_class = ImportBatchSerializer

    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)
        require_import(request.user)

    def get_queryset(self):
        batches = ImportBatch.objects.select_related("uploaded_by")
        if self.request.user.role == "admin":
            return batches
        return batches.filter(uploaded_by=self.request.user)

    def list(self, request):
        batches = self.get_queryset()
        outcome = request.query_params.get("status")
        if outcome:
            batches = batches.filter(status=outcome)
        page = self.paginate_queryset(batches)
        serializer = self.get_serializer(page, many=True)
        return self.get_paginated_response(serializer.data)

    def create(self, request):
        upload = request.FILES.get("file")
        if upload is None:
            raise ValidationError({"file": "Attach a CSV file."})
        content = upload.read()
        if len(content) > 5 * 1024 * 1024:
            raise ValidationError({"file": "The file is larger than 5 MB."})
        rows = cleaning.read_rows(content)
        if not rows:
            raise ValidationError({"file": "The file has no data rows."})
        if len(rows) > 5000:
            raise ValidationError({"file": "The file has more than 5000 rows."})

        job_lookup = {job.title.lower(): job.id for job in Job.objects.all()}
        existing = {email.lower() for email in Candidate.objects.values_list("email", flat=True)}
        seen: set[str] = set()

        batch = ImportBatch.objects.create(uploaded_by=request.user, filename=upload.name)
        counts = {"clean": 0, "fixed": 0, "rejected": 0, "duplicate": 0}
        for row in rows:
            mapping = cleaning.map_headers(row["raw"].keys())
            canonical = {}
            for key, value in row["raw"].items():
                field = mapping.get(key, key)
                if field in canonical and cleaning.normalize_whitespace(canonical[field]):
                    continue
                canonical[field] = value
            result = cleaning.clean_row(canonical, job_lookup, seen, existing)
            if result["cleaned"].get("email"):
                seen.add(result["cleaned"]["email"])
            counts[result["outcome"]] += 1
            ImportRow.objects.create(
                batch=batch,
                row_number=row["row_number"],
                raw=row["raw"],
                cleaned=result["cleaned"],
                issues=result["issues"],
                outcome=result["outcome"],
            )
        batch.total_rows = len(rows)
        batch.clean_rows = counts["clean"]
        batch.fixed_rows = counts["fixed"]
        batch.rejected_rows = counts["rejected"]
        batch.duplicate_rows = counts["duplicate"]
        batch.status = ImportBatch.Status.PREVIEWED
        batch.save()
        return Response(ImportBatchSerializer(batch).data, status=status.HTTP_201_CREATED)

    def retrieve(self, request, pk=None):
        return Response(ImportBatchSerializer(self.get_object()).data)

    @action(detail=True, methods=["get"])
    def rows(self, request, pk=None):
        batch = self.get_object()
        rows = batch.rows.all()
        outcome = request.query_params.get("outcome")
        if outcome:
            rows = rows.filter(outcome=outcome)
        return Response(ImportRowSerializer(rows, many=True).data)

    @action(detail=True, methods=["patch"], url_path=r"rows/(?P<row_id>[^/.]+)")
    def patch_row(self, request, pk=None, row_id=None):
        batch = self.get_object()
        if batch.status != ImportBatch.Status.PREVIEWED:
            raise ValidationError({"detail": "This batch can no longer be edited."})
        row = batch.rows.filter(id=row_id).first()
        if row is None:
            return Response({"detail": "Row not found.", "code": "not_found"}, status=404)
        cleaned = dict(row.cleaned or {})
        updates = request.data.get("cleaned", request.data)
        for key, value in updates.items():
            if key in cleaned or key in {
                "full_name",
                "email",
                "phone",
                "location",
                "stage",
                "skills",
            }:
                cleaned[key] = value
        if isinstance(cleaned.get("skills"), str):
            cleaned["skills"] = cleaning.clean_skills(cleaned["skills"])
        email, email_problem = cleaning.clean_email(cleaned.get("email", ""))
        cleaned["email"] = email
        if not cleaning.normalize_whitespace(cleaned.get("full_name", "")) or email_problem:
            row.outcome = ImportRow.Outcome.REJECTED
        else:
            row.outcome = ImportRow.Outcome.FIXED
        row.cleaned = cleaned
        row.save()
        return Response(ImportRowSerializer(row).data)

    @action(detail=True, methods=["post"])
    def commit(self, request, pk=None):
        with transaction.atomic():
            batch = ImportBatch.objects.select_for_update().get(pk=self.get_object().pk)
            if batch.status != ImportBatch.Status.PREVIEWED:
                raise ValidationError({"detail": "This batch was already committed or discarded."})
            imported = 0
            for row in batch.rows.filter(
                outcome__in=[ImportRow.Outcome.CLEAN, ImportRow.Outcome.FIXED]
            ):
                data = dict(row.cleaned or {})
                stage = data.pop("stage", Candidate.Stage.APPLIED)
                data.pop("job_id", None)
                job_id = (row.cleaned or {}).get("job_id")
                data["job_id"] = job_id
                if data.get("experience_years") is not None:
                    data["experience_years"] = Decimal(str(data["experience_years"]))
                candidate = services.create_candidate(
                    request.user, data, via=AuditLog.Via.IMPORT, stage=stage
                )
                StageEvent.objects.create(
                    candidate=candidate,
                    from_stage="",
                    to_stage=stage,
                    changed_by=request.user,
                    via=StageEvent.Via.IMPORT,
                )
                imported += 1
            batch.status = ImportBatch.Status.COMMITTED
            batch.save()
        return Response({"imported": imported, "batch": ImportBatchSerializer(batch).data})

    @action(detail=True, methods=["post"])
    def discard(self, request, pk=None):
        batch = self.get_object()
        batch.status = ImportBatch.Status.DISCARDED
        batch.save()
        return Response(ImportBatchSerializer(batch).data)

    @action(detail=True, methods=["get"], url_path="report")
    def report(self, request, pk=None):
        batch = self.get_object()
        buffer = io.StringIO()
        writer = csv.writer(buffer)
        writer.writerow(["row", "outcome", "field", "problem", "fix"])
        for row in batch.rows.all():
            if not row.issues:
                writer.writerow([row.row_number, row.outcome, "", "", ""])
            for issue in row.issues:
                writer.writerow(
                    [
                        row.row_number,
                        row.outcome,
                        issue.get("field", ""),
                        issue.get("problem", ""),
                        issue.get("fix", ""),
                    ]
                )
        response = HttpResponse(buffer.getvalue(), content_type="text/csv")
        response["Content-Disposition"] = f'attachment; filename="import-{batch.id}-report.csv"'
        return response

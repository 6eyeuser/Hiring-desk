from pathlib import Path

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile

from apps.hiring.models import AuditLog, Candidate, Job
from apps.imports.models import ImportBatch, ImportRow

SAMPLE = Path(__file__).resolve().parents[2] / "sample-data" / "messy_candidates.csv"


@pytest.fixture
def jobs(db):
    for title, department in [
        ("Senior Backend Engineer", "Engineering"),
        ("Frontend Engineer", "Engineering"),
        ("Product Designer", "Design"),
        ("Data Analyst", "Analytics"),
        ("Engineering Manager", "Engineering"),
        ("HR Business Partner", "People"),
    ]:
        Job.objects.create(title=title, department=department, location="Bengaluru")


def upload(client):
    upload_file = SimpleUploadedFile("messy.csv", SAMPLE.read_bytes(), content_type="text/csv")
    return client.post("/api/imports/", {"file": upload_file}, format="multipart")


@pytest.mark.django_db
def test_upload_cleans_rows_and_counts_outcomes(recruiter_client, jobs):
    response = upload(recruiter_client)
    assert response.status_code == 201
    assert response.data["total_rows"] == 59
    assert response.data["clean_rows"] == 2
    assert response.data["fixed_rows"] == 48
    assert response.data["rejected_rows"] == 4
    assert response.data["duplicate_rows"] == 5
    assert response.data["status"] == "previewed"

    batch = ImportBatch.objects.get()
    fixed = batch.rows.filter(outcome=ImportRow.Outcome.FIXED).first()
    assert fixed.issues
    rejected = batch.rows.filter(outcome=ImportRow.Outcome.REJECTED).first()
    assert any(issue["field"] == "email" for issue in rejected.issues)


@pytest.mark.django_db
def test_viewer_cannot_import(viewer_client, jobs):
    assert upload(viewer_client).status_code == 403


@pytest.mark.django_db
def test_patch_row_and_commit(recruiter_client, jobs):
    response = upload(recruiter_client)
    batch_id = response.data["id"]
    batch = ImportBatch.objects.get(id=batch_id)
    rejected = batch.rows.filter(outcome=ImportRow.Outcome.REJECTED).first()

    patch = recruiter_client.patch(
        f"/api/imports/{batch_id}/rows/{rejected.id}/",
        {"cleaned": {**rejected.cleaned, "email": "fixed.person@test.dev"}},
        format="json",
    )
    assert patch.status_code == 200
    assert patch.data["outcome"] == "fixed"

    commit = recruiter_client.post(f"/api/imports/{batch_id}/commit/")
    assert commit.status_code == 200
    assert commit.data["imported"] == 51
    assert Candidate.objects.count() == 51
    assert AuditLog.objects.filter(via=AuditLog.Via.IMPORT).count() >= 51
    assert Candidate.objects.filter(email="fixed.person@test.dev").exists()

    again = recruiter_client.post(f"/api/imports/{batch_id}/commit/")
    assert again.status_code == 400


@pytest.mark.django_db
def test_commit_rolls_back_on_failure(recruiter_client, jobs, monkeypatch):
    response = upload(recruiter_client)
    batch_id = response.data["id"]

    from apps.hiring import services
    from apps.imports import views

    original = services.create_candidate
    calls = {"count": 0}

    def failing_create(*args, **kwargs):
        calls["count"] += 1
        if calls["count"] == 2:
            raise RuntimeError("boom")
        return original(*args, **kwargs)

    monkeypatch.setattr(views.services, "create_candidate", failing_create)
    with pytest.raises(RuntimeError):
        recruiter_client.post(f"/api/imports/{batch_id}/commit/")
    assert Candidate.objects.count() == 0
    assert ImportBatch.objects.get(id=batch_id).status == "previewed"


@pytest.mark.django_db
def test_discard_prevents_commit(recruiter_client, jobs):
    batch_id = upload(recruiter_client).data["id"]
    assert recruiter_client.post(f"/api/imports/{batch_id}/discard/").data["status"] == "discarded"
    assert recruiter_client.post(f"/api/imports/{batch_id}/commit/").status_code == 400


@pytest.mark.django_db
def test_report_csv_downloads(recruiter_client, jobs):
    batch_id = upload(recruiter_client).data["id"]
    response = recruiter_client.get(f"/api/imports/{batch_id}/report.csv")
    assert response.status_code == 200
    assert response["Content-Type"] == "text/csv"
    assert b"problem" in response.content
    assert b"notice_period_days" in response.content


@pytest.mark.django_db
def test_import_list_is_newest_first_and_includes_uploader(recruiter_client, jobs):
    first = upload(recruiter_client).data["id"]
    second = upload(recruiter_client).data["id"]
    response = recruiter_client.get("/api/imports/")
    assert response.status_code == 200
    assert response.data["count"] == 2
    assert [batch["id"] for batch in response.data["results"]] == [second, first]
    batch = response.data["results"][0]
    assert batch["uploaded_by_name"] == "Riya Kapoor"
    assert set(batch) >= {
        "id",
        "filename",
        "status",
        "total_rows",
        "clean_rows",
        "fixed_rows",
        "rejected_rows",
        "duplicate_rows",
        "uploaded_by",
        "uploaded_by_name",
        "created_at",
    }


@pytest.mark.django_db
def test_import_list_scopes_rows_to_the_caller(admin_client, recruiter_client, jobs):
    recruiter_batch = upload(recruiter_client).data["id"]
    admin_batch = upload(admin_client).data["id"]

    as_admin = admin_client.get("/api/imports/")
    assert as_admin.data["count"] == 2
    assert {batch["id"] for batch in as_admin.data["results"]} == {recruiter_batch, admin_batch}

    as_recruiter = recruiter_client.get("/api/imports/")
    assert [batch["id"] for batch in as_recruiter.data["results"]] == [recruiter_batch]


@pytest.mark.django_db
def test_import_list_filters_by_status_and_paginates(recruiter_client, jobs):
    batch_id = upload(recruiter_client).data["id"]
    recruiter_client.post(f"/api/imports/{batch_id}/discard/")
    assert recruiter_client.get("/api/imports/?status=discarded").data["count"] == 1
    assert recruiter_client.get("/api/imports/?status=committed").data["count"] == 0
    assert recruiter_client.get("/api/imports/?page_size=1").data["results"][0]["id"] == batch_id


@pytest.mark.django_db
def test_viewer_cannot_list_imports(viewer_client):
    assert viewer_client.get("/api/imports/").status_code == 403

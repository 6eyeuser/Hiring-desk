import pytest

from apps.hiring.models import Candidate


def job_payload():
    return {
        "title": "New Role",
        "department": "Engineering",
        "location": "Remote",
        "status": "open",
    }


def candidate_payload():
    return {"full_name": "New Person", "email": "new.person@test.dev", "stage": "applied"}


@pytest.mark.django_db
def test_admin_can_manage_everything(admin_client, own_job, candidate):
    assert admin_client.post("/api/jobs/", job_payload()).status_code == 201
    assert admin_client.patch(f"/api/jobs/{own_job.id}/", {"title": "Renamed"}).status_code == 200
    assert admin_client.delete(f"/api/jobs/{own_job.id}/").status_code == 204
    assert admin_client.post("/api/candidates/", candidate_payload()).status_code == 201
    assert (
        admin_client.patch(
            f"/api/candidates/{candidate.id}/", {"phone": "+919999999999"}
        ).status_code
        == 200
    )
    assert admin_client.delete(f"/api/candidates/{candidate.id}/").status_code == 204
    assert admin_client.get("/api/audit/").status_code == 200
    assert admin_client.get("/api/users/").status_code == 200


@pytest.mark.django_db
def test_recruiter_can_create_and_edit_own_records(recruiter_client, own_job, candidate):
    response = recruiter_client.post("/api/jobs/", job_payload())
    assert response.status_code == 201
    assert (
        recruiter_client.patch(f"/api/jobs/{own_job.id}/", {"title": "Renamed"}).status_code == 200
    )
    assert (
        recruiter_client.patch(
            f"/api/candidates/{candidate.id}/", {"phone": "+919999999999"}
        ).status_code
        == 200
    )
    assert (
        recruiter_client.post(
            f"/api/candidates/{candidate.id}/move/", {"to_stage": "interview"}
        ).status_code
        == 200
    )


@pytest.mark.django_db
def test_recruiter_cannot_delete(recruiter_client, own_job, candidate):
    assert recruiter_client.delete(f"/api/jobs/{own_job.id}/").status_code == 403
    assert recruiter_client.delete(f"/api/candidates/{candidate.id}/").status_code == 403


@pytest.mark.django_db
def test_recruiter_cannot_touch_admin_owned_records(recruiter_client, other_job):
    other_candidate = Candidate.objects.create(
        full_name="Other Person", email="other@test.dev", job=other_job
    )
    assert (
        recruiter_client.patch(f"/api/jobs/{other_job.id}/", {"title": "Nope"}).status_code == 403
    )
    assert (
        recruiter_client.patch(
            f"/api/candidates/{other_candidate.id}/", {"phone": "+919999999999"}
        ).status_code
        == 403
    )
    assert (
        recruiter_client.post(
            f"/api/candidates/{other_candidate.id}/move/", {"to_stage": "interview"}
        ).status_code
        == 403
    )


@pytest.mark.django_db
def test_recruiter_can_edit_candidate_without_job(recruiter_client):
    free_candidate = Candidate.objects.create(full_name="Free Agent", email="free@test.dev")
    assert (
        recruiter_client.patch(
            f"/api/candidates/{free_candidate.id}/", {"phone": "+919999999999"}
        ).status_code
        == 200
    )


@pytest.mark.django_db
def test_viewer_is_read_only(viewer_client, own_job, candidate):
    assert viewer_client.get("/api/jobs/").status_code == 200
    assert viewer_client.get("/api/candidates/").status_code == 200
    assert viewer_client.get("/api/dashboard/summary/").status_code == 200
    assert viewer_client.post("/api/jobs/", job_payload()).status_code == 403
    assert viewer_client.patch(f"/api/jobs/{own_job.id}/", {"title": "Nope"}).status_code == 403
    assert viewer_client.post("/api/candidates/", candidate_payload()).status_code == 403
    assert (
        viewer_client.post(
            f"/api/candidates/{candidate.id}/move/", {"to_stage": "interview"}
        ).status_code
        == 403
    )
    assert viewer_client.get("/api/audit/").status_code == 403
    assert viewer_client.get("/api/users/").status_code == 403


@pytest.mark.django_db
def test_viewer_cannot_upload_documents(viewer_client, admin):
    assert (
        viewer_client.post("/api/documents/", {"title": "X"}, format="multipart").status_code == 403
    )


@pytest.mark.django_db
def test_document_upload_admin_only(recruiter_client, admin_client):
    import io

    content = b"# Policy\n\nOffer is valid for 7 days."
    upload = io.BytesIO(content)
    upload.name = "policy.md"
    response = recruiter_client.post("/api/documents/", {"file": upload}, format="multipart")
    assert response.status_code == 403

    upload = io.BytesIO(content)
    upload.name = "policy.md"
    response = admin_client.post("/api/documents/", {"file": upload}, format="multipart")
    assert response.status_code == 201

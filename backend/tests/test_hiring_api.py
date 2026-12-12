import pytest
from rest_framework.test import APIClient

from apps.hiring.models import AuditLog, Candidate, StageEvent


@pytest.mark.django_db
def test_login_sets_refresh_cookie_and_returns_access(api, recruiter):
    response = api.post(
        "/api/auth/login/", {"email": recruiter.email, "password": "testpass123"}, format="json"
    )
    assert response.status_code == 200
    assert response.data["access"]
    assert response.data["user"]["role"] == "recruiter"
    assert "refresh_token" in response.cookies


@pytest.mark.django_db
def test_login_rejects_bad_password(api, recruiter):
    response = api.post(
        "/api/auth/login/", {"email": recruiter.email, "password": "wrong"}, format="json"
    )
    assert response.status_code == 401
    assert response.data["code"] == "invalid_credentials"


@pytest.mark.django_db
def test_me_returns_permission_map(recruiter_client, recruiter):
    response = recruiter_client.get("/api/auth/me/")
    assert response.status_code == 200
    assert response.data["permissions"]["job.create"] is True
    assert response.data["permissions"]["job.delete"] is False


@pytest.mark.django_db
def test_candidate_create_move_and_history(recruiter_client, own_job, recruiter):
    response = recruiter_client.post(
        "/api/candidates/",
        {
            "full_name": "Nikhil Rao",
            "email": "Nikhil.Rao@test.dev",
            "job": own_job.id,
            "stage": "applied",
            "skills": ["python"],
        },
        format="json",
    )
    assert response.status_code == 201
    candidate_id = response.data["id"]
    assert response.data["email"] == "nikhil.rao@test.dev"

    move = recruiter_client.post(
        f"/api/candidates/{candidate_id}/move/", {"to_stage": "interview"}, format="json"
    )
    assert move.status_code == 200
    assert move.data["stage"] == "interview"
    assert StageEvent.objects.filter(candidate_id=candidate_id, to_stage="interview").exists()
    assert AuditLog.objects.filter(
        action="candidate.stage_change", entity_id=candidate_id, actor=recruiter
    ).exists()

    history = recruiter_client.get(f"/api/candidates/{candidate_id}/history/")
    assert history.status_code == 200
    assert history.data[0]["to_stage"] == "interview"


@pytest.mark.django_db
def test_candidate_email_uniqueness_is_case_insensitive(recruiter_client, candidate):
    response = recruiter_client.post(
        "/api/candidates/",
        {"full_name": "Copy", "email": candidate.email.upper()},
        format="json",
    )
    assert response.status_code == 400
    assert "email" in response.data["detail"]


@pytest.mark.django_db
def test_job_pipeline_groups_candidates(recruiter_client, own_job, candidate):
    response = recruiter_client.get(f"/api/jobs/{own_job.id}/pipeline/")
    assert response.status_code == 200
    assert len(response.data["stages"]["screening"]) == 1


@pytest.mark.django_db
def test_candidate_filters(recruiter_client, own_job, candidate):
    response = recruiter_client.get("/api/candidates/?stage=screening&max_notice_days=20")
    assert response.status_code == 200
    assert response.data["count"] == 1
    response = recruiter_client.get("/api/candidates/?skill=python&min_exp=3")
    assert response.data["count"] == 1
    response = recruiter_client.get("/api/candidates/?q=nobody")
    assert response.data["count"] == 0


@pytest.mark.django_db
def test_dashboard_summary_matches_the_card_contract(recruiter_client, own_job, candidate):
    response = recruiter_client.get("/api/dashboard/summary/")
    assert response.status_code == 200
    assert set(response.data) == {
        "total_candidates",
        "open_jobs",
        "stage_counts",
        "joinable_buckets",
        "joinable_total",
        "stale_count",
        "recent_activity",
        "recent_imports",
    }
    assert response.data["total_candidates"] == 1
    assert response.data["open_jobs"] == 1
    assert response.data["joinable_buckets"] == {
        "immediate": 0,
        "within_15": 1,
        "within_30": 0,
    }
    assert response.data["joinable_total"] == 1
    assert response.data["stage_counts"]["screening"] == 1
    assert response.data["recent_imports"] == []


@pytest.mark.django_db
def test_dashboard_activity_reads_as_a_sentence(recruiter_client, own_job, candidate):
    recruiter_client.post(
        f"/api/candidates/{candidate.id}/move/", {"to_stage": "interview"}, format="json"
    )
    response = recruiter_client.get("/api/dashboard/summary/")
    activity = response.data["recent_activity"][0]
    assert activity["summary"] == "Riya Kapoor moved Ananya Iyer from Screening to Interview"
    assert activity["actor_name"] == "Riya Kapoor"
    assert activity["entity_type"] == "candidate"
    assert activity["entity_id"] == candidate.id
    assert "stage_change" not in activity["summary"]


@pytest.mark.django_db
def test_viewer_dashboard_hides_recent_imports(viewer_client, candidate):
    response = viewer_client.get("/api/dashboard/summary/")
    assert response.status_code == 200
    assert response.data["recent_imports"] == []


@pytest.mark.django_db
def test_pipeline_contract_and_job_filter(admin_client, own_job, other_job, candidate):
    response = admin_client.get("/api/pipeline/")
    assert response.status_code == 200
    stages = response.data["stages"]
    assert [stage["key"] for stage in stages] == [
        "applied",
        "screening",
        "interview",
        "offer",
        "hired",
        "rejected",
    ]
    screening = stages[1]
    assert screening["label"] == "Screening"
    assert screening["count"] == 1
    assert screening["has_more"] is False
    assert set(screening["candidates"][0]) == {
        "id",
        "full_name",
        "job_title",
        "skills",
        "notice_period_days",
        "updated_at",
    }
    assert screening["candidates"][0]["job_title"] == own_job.title

    filtered = admin_client.get(f"/api/pipeline/?job={other_job.id}")
    assert filtered.status_code == 200
    assert sum(stage["count"] for stage in filtered.data["stages"]) == 0

    assert admin_client.get("/api/pipeline/?job=not-a-number").status_code == 400


@pytest.mark.django_db
def test_pagination_caps_page_size(recruiter_client, own_job):
    for index in range(120):
        Candidate.objects.create(
            full_name=f"Person {index}", email=f"person{index}@test.dev", job=own_job
        )
    response = recruiter_client.get("/api/candidates/?page_size=500")
    assert response.data["count"] == 120
    assert len(response.data["results"]) == 100
    response = recruiter_client.get("/api/candidates/")
    assert len(response.data["results"]) == 20


@pytest.mark.django_db
def test_unauthenticated_request_is_rejected():
    client = APIClient()
    assert client.get("/api/candidates/").status_code == 401

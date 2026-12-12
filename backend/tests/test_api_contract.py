"""Contract test: every endpoint the frontend calls must resolve on the backend.

The list mirrors the request paths in ``frontend/src/api/``. Each call is made as an
authenticated admin and must return a status other than 404 (route/object missing) or
405 (method not allowed). A 400 from an intentionally empty body is acceptable: it proves
the route and method exist.
"""

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APIClient

from apps.assistant.models import Conversation, PendingAction
from apps.hiring.models import Candidate, Job
from apps.imports.models import ImportBatch, ImportRow
from apps.knowledge.models import Document, DocumentChunk

pytestmark = pytest.mark.django_db


@pytest.fixture
def admin_client(admin):
    client = APIClient()
    client.force_authenticate(admin)
    return client


@pytest.fixture
def fixtures(admin):
    job = Job.objects.create(
        title="Backend Engineer",
        department="Engineering",
        location="Bengaluru",
        status=Job.Status.OPEN,
        owner=admin,
        required_skills=["python"],
    )
    candidate = Candidate.objects.create(
        full_name="Ananya Iyer",
        email="ananya.iyer@contract.dev",
        job=job,
        stage=Candidate.Stage.SCREENING,
        skills=["python"],
    )
    document = Document.objects.create(
        title="leave_policy.pdf",
        file=SimpleUploadedFile("leave_policy.pdf", b"%PDF-1.4 test"),
        uploaded_by=admin,
        status=Document.Status.READY,
    )
    chunk = DocumentChunk.objects.create(document=document, ordinal=1, page=2, text="notice period")
    batch = ImportBatch.objects.create(uploaded_by=admin, filename="messy.csv")
    row = ImportRow.objects.create(
        batch=batch, row_number=1, raw={"name": "x"}, cleaned={"name": "x"}, outcome="clean"
    )
    conversation = Conversation.objects.create(user=admin, title="Who can join?")
    action = PendingAction.objects.create(
        user=admin,
        conversation=conversation,
        kind=PendingAction.Kind.MOVE_CANDIDATE_STAGE,
        target_type="candidate",
        target_id=candidate.id,
        payload={"to_stage": "interview", "from_stage": "screening"},
        summary="Move Ananya Iyer to Interview",
    )
    return {
        "job": job,
        "candidate": candidate,
        "document": document,
        "chunk": chunk,
        "batch": batch,
        "row": row,
        "conversation": conversation,
        "action": action,
    }


def _paths(f):
    """(method, path, kwargs) for every non-delete frontend request."""
    job = f["job"].id
    cand = f["candidate"].id
    doc = f["document"].id
    chunk = f["chunk"].ordinal
    batch = f["batch"].id
    row = f["row"].id
    conv = f["conversation"].id
    action = f["action"].id
    return [
        ("get", "/api/auth/me/", {}),
        ("get", "/api/dashboard/summary/", {}),
        ("get", "/api/pipeline/", {}),
        ("get", f"/api/pipeline/?job={job}", {}),
        ("get", "/api/imports/", {}),
        ("post", "/api/imports/", {"format": "multipart"}),
        ("get", f"/api/imports/{batch}/", {}),
        ("get", f"/api/imports/{batch}/rows/", {}),
        ("patch", f"/api/imports/{batch}/rows/{row}/", {"format": "json"}),
        ("post", f"/api/imports/{batch}/commit/", {"format": "json"}),
        ("post", f"/api/imports/{batch}/discard/", {}),
        ("get", f"/api/imports/{batch}/report.csv", {}),
        ("get", "/api/audit/", {}),
        ("get", "/api/users/", {}),
        ("post", "/api/users/", {"format": "json"}),
        ("patch", f"/api/users/{f['candidate'].job.owner_id}/", {"format": "json"}),
        ("get", "/api/assistant/conversations/", {}),
        ("get", f"/api/assistant/conversations/{conv}/", {}),
        ("post", "/api/assistant/conversations/", {"format": "json"}),
        ("post", f"/api/assistant/actions/{action}/approve/", {}),
        ("post", f"/api/assistant/actions/{action}/reject/", {}),
        ("get", "/api/candidates/", {}),
        ("get", f"/api/candidates/{cand}/", {}),
        ("post", "/api/candidates/", {"format": "json"}),
        ("patch", f"/api/candidates/{cand}/", {"format": "json"}),
        ("post", f"/api/candidates/{cand}/move/", {"format": "json"}),
        ("get", f"/api/candidates/{cand}/history/", {}),
        ("get", "/api/documents/", {}),
        ("get", f"/api/documents/{doc}/chunks/{chunk}/", {}),
        ("get", "/api/jobs/", {}),
        ("get", f"/api/jobs/{job}/", {}),
        ("post", "/api/jobs/", {"format": "json"}),
        ("patch", f"/api/jobs/{job}/", {"format": "json"}),
        ("get", f"/api/jobs/{job}/pipeline/", {}),
    ]


def test_every_frontend_route_resolves(admin_client, fixtures):
    failures = []
    for method, path, kwargs in _paths(fixtures):
        status = getattr(admin_client, method)(path, {}, **kwargs).status_code
        if status in (404, 405):
            failures.append(f"{method.upper()} {path} -> {status}")
    assert not failures, "missing or wrong routes:\n" + "\n".join(failures)


def test_delete_routes_resolve(admin_client, admin):
    # Deleting a fresh object proves the route and method exist without breaking the
    # fixtures used above.
    throwaway_job = Job.objects.create(
        title="Temp",
        department="Eng",
        location="Remote",
        status=Job.Status.DRAFT,
        owner=admin,
        required_skills=[],
    )
    throwaway_candidate = Candidate.objects.create(
        full_name="Temp",
        email="t@contract.dev",
        job=throwaway_job,
        stage=Candidate.Stage.APPLIED,
    )
    throwaway_doc = Document.objects.create(
        title="t.md",
        file=SimpleUploadedFile("t.md", b"# x"),
        uploaded_by=admin,
    )
    for path in (
        f"/api/candidates/{throwaway_candidate.id}/",
        f"/api/documents/{throwaway_doc.id}/",
        f"/api/jobs/{throwaway_job.id}/",
    ):
        status = admin_client.delete(path).status_code
        assert status not in (404, 405), f"DELETE {path} -> {status}"

from pathlib import Path

import pytest
from django.core.files.base import ContentFile

from apps.knowledge.chunking import chunk_document, estimate_tokens
from apps.knowledge.extraction import ExtractedDocument, ExtractedSection
from apps.knowledge.ingestion import ingest
from apps.knowledge.models import Document, DocumentChunk
from apps.knowledge.retrieval import search

POLICY = Path(__file__).resolve().parents[2] / "sample-data" / "leave_and_notice_policy.md"


@pytest.fixture
def policy_document(db, admin):
    document = Document(
        title="Leave and Notice Policy", kind=Document.Kind.POLICY, uploaded_by=admin
    )
    document.file.save("policy.md", ContentFile(POLICY.read_bytes()), save=True)
    return ingest(document)


@pytest.mark.django_db
def test_markdown_extraction_keeps_headings(policy_document):
    assert policy_document.status == Document.Status.READY
    headings = set(policy_document.chunks.values_list("heading", flat=True))
    assert "Notice period" in headings
    assert "Offer policy" in headings


@pytest.mark.django_db
def test_chunks_stay_within_target_range(policy_document):
    chunks = list(policy_document.chunks.all())
    assert len(chunks) >= 2
    assert all(chunk.token_count <= 300 for chunk in chunks)
    assert all(chunk.text.strip() for chunk in chunks)


def test_chunking_never_splits_mid_sentence():
    document = ExtractedDocument(
        sections=[
            ExtractedSection(
                text=(
                    "The standard notice period is 60 days. "
                    "Buyout is allowed for up to 30 days with manager approval. "
                    "Immediate joiners get a joining bonus. "
                    "Offers are valid for seven days."
                )
                * 20,
                page=1,
                heading="Notice",
            )
        ]
    )
    chunks = chunk_document(document)
    for chunk in chunks:
        assert chunk.text.strip().endswith((".", "!", "?"))
    assert estimate_tokens(chunks[0].text) <= 300


def test_extract_rejects_unknown_type():
    from apps.knowledge.extraction import ExtractionError
    from apps.knowledge.extraction import extract as extract_file

    with pytest.raises(ExtractionError):
        extract_file("resume.exe", b"binary")


@pytest.mark.django_db
def test_retrieval_finds_policy_answer(policy_document):
    hits = search("What is the offer validity period?", k=5)
    assert hits
    assert any("7 days" in hit.text for hit in hits[:3])


@pytest.mark.django_db
def test_retrieval_finds_notice_buyout(policy_document):
    hits = search("notice period buyout manager approval", k=5)
    assert hits
    assert "30 days" in hits[0].text


@pytest.mark.django_db
def test_retrieval_returns_empty_for_nonsense(policy_document):
    assert search("quantum chromodynamics lattice gauge") == []


@pytest.mark.django_db
def test_document_upload_endpoint(admin_client):
    from django.core.files.uploadedfile import SimpleUploadedFile

    upload = SimpleUploadedFile("policy.md", POLICY.read_bytes(), content_type="text/markdown")
    response = admin_client.post(
        "/api/documents/", {"file": upload, "title": "Policy"}, format="multipart"
    )
    assert response.status_code == 201
    document_id = response.data["id"]
    assert DocumentChunk.objects.filter(document_id=document_id).exists()
    chunk = admin_client.get(f"/api/documents/{document_id}/chunks/1/")
    assert chunk.status_code == 200
    assert chunk.data["text"]


@pytest.mark.django_db
def test_upload_rejects_a_file_that_is_not_really_a_pdf(admin_client):
    from django.core.files.uploadedfile import SimpleUploadedFile

    upload = SimpleUploadedFile("fake.pdf", b"this is plain text", content_type="application/pdf")
    response = admin_client.post("/api/documents/", {"file": upload}, format="multipart")
    assert response.status_code == 400
    assert "not a PDF" in response.data["detail"]


@pytest.mark.django_db
def test_stale_pdf_extraction_error(admin, db):

    document = Document.objects.create(title="Broken", uploaded_by=admin)
    document.file.save("broken.pdf", ContentFile(b"not a pdf"), save=True)
    ingest(document)
    assert document.status == Document.Status.FAILED
    assert document.error_message

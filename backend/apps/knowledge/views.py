from pathlib import Path

from django.conf import settings
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response

from apps.accounts.permissions import can
from apps.knowledge.ingestion import ingest
from apps.knowledge.models import Document
from apps.knowledge.serializers import DocumentChunkSerializer, DocumentSerializer

ALLOWED_SUFFIXES = {".pdf", ".docx", ".txt", ".md"}


class DocumentViewSet(viewsets.ModelViewSet):
    serializer_class = DocumentSerializer
    queryset = Document.objects.all()
    http_method_names = ["get", "post", "delete", "head", "options"]

    def get_queryset(self):
        return Document.objects.order_by("-created_at")

    def create(self, request):
        if not can(request.user, "document.upload"):
            raise PermissionDenied("Only admins can upload documents.")
        upload = request.FILES.get("file")
        if upload is None:
            raise ValidationError({"file": "Attach a document."})
        suffix = Path(upload.name).suffix.lower()
        if suffix not in ALLOWED_SUFFIXES:
            raise ValidationError({"file": "Only PDF, DOCX, TXT and MD files are supported."})
        if upload.size > settings.MAX_DOCUMENT_BYTES:
            raise ValidationError({"file": "The document is larger than 10 MB."})
        header = upload.read(8)
        upload.seek(0)
        if suffix == ".pdf" and not header.startswith(b"%PDF"):
            raise ValidationError({"file": "That file is not a PDF."})
        if suffix == ".docx" and not header.startswith(b"PK"):
            raise ValidationError({"file": "That file is not a DOCX document."})
        title = request.data.get("title") or Path(upload.name).stem.replace("_", " ").title()
        kind = request.data.get("kind", Document.Kind.POLICY)
        if kind not in Document.Kind.values:
            kind = Document.Kind.POLICY
        document = Document.objects.create(
            title=str(title)[:200], file=upload, kind=kind, uploaded_by=request.user
        )
        document = ingest(document)
        if document.status == Document.Status.FAILED:
            return Response(
                DocumentSerializer(document).data, status=status.HTTP_422_UNPROCESSABLE_ENTITY
            )
        return Response(DocumentSerializer(document).data, status=status.HTTP_201_CREATED)

    def destroy(self, request, *args, **kwargs):
        if not can(request.user, "document.delete"):
            raise PermissionDenied("Only admins can delete documents.")
        document = self.get_object()
        document.file.delete(save=False)
        document.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=["get"], url_path=r"chunks/(?P<ordinal>[^/.]+)")
    def chunk(self, request, pk=None, ordinal=None):
        document = self.get_object()
        chunk = document.chunks.filter(ordinal=ordinal).first()
        if chunk is None:
            return Response({"detail": "Chunk not found.", "code": "not_found"}, status=404)
        return Response(DocumentChunkSerializer(chunk).data)

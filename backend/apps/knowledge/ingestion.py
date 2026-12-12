"""Turn an uploaded document into chunks. Shared by the API and the seed command."""

from apps.knowledge import extraction
from apps.knowledge.chunking import chunk_document
from apps.knowledge.models import Document, DocumentChunk


def ingest(document: Document) -> Document:
    try:
        document.file.open("rb")
        content = document.file.read()
        document.file.close()
        extracted = extraction.extract(document.file.name, content)
        chunks = chunk_document(extracted)
        if not chunks:
            raise extraction.ExtractionError("No text chunks could be produced.")
        DocumentChunk.objects.filter(document=document).delete()
        DocumentChunk.objects.bulk_create(
            [
                DocumentChunk(
                    document=document,
                    ordinal=chunk.ordinal,
                    page=chunk.page,
                    heading=chunk.heading[:200],
                    text=chunk.text,
                    token_count=chunk.token_count,
                )
                for chunk in chunks
            ]
        )
        document.page_count = extracted.page_count
        document.status = Document.Status.READY
        document.error_message = ""
        document.save()
    except Exception as error:
        document.status = Document.Status.FAILED
        document.error_message = str(error)
        document.save()
    return document

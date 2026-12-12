from rest_framework import serializers

from apps.knowledge.models import Document, DocumentChunk


class DocumentChunkSerializer(serializers.ModelSerializer):
    class Meta:
        model = DocumentChunk
        fields = ["id", "ordinal", "page", "heading", "text", "token_count"]


class DocumentSerializer(serializers.ModelSerializer):
    chunk_count = serializers.IntegerField(source="chunks.count", read_only=True)
    uploaded_by_name = serializers.CharField(
        source="uploaded_by.full_name", read_only=True, default=""
    )

    class Meta:
        model = Document
        fields = [
            "id",
            "title",
            "file",
            "kind",
            "uploaded_by",
            "uploaded_by_name",
            "page_count",
            "status",
            "error_message",
            "chunk_count",
            "created_at",
        ]
        read_only_fields = [
            "id",
            "uploaded_by",
            "page_count",
            "status",
            "error_message",
            "created_at",
        ]

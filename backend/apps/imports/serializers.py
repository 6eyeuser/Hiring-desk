from rest_framework import serializers

from apps.imports import cleaning
from apps.imports.models import ImportBatch, ImportRow


class ImportRowSerializer(serializers.ModelSerializer):
    raw_canonical = serializers.SerializerMethodField()

    class Meta:
        model = ImportRow
        fields = ["id", "row_number", "raw", "raw_canonical", "cleaned", "issues", "outcome"]

    def get_raw_canonical(self, obj):
        mapping = cleaning.map_headers(obj.raw.keys())
        return {mapping.get(key, key): value for key, value in obj.raw.items()}


class ImportBatchSerializer(serializers.ModelSerializer):
    uploaded_by_name = serializers.CharField(
        source="uploaded_by.full_name", read_only=True, default=""
    )

    class Meta:
        model = ImportBatch
        fields = [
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
        ]
        read_only_fields = ["uploaded_by", "created_at"]

from rest_framework import serializers

from apps.assistant.models import Conversation, Message, PendingAction


class PendingActionSerializer(serializers.ModelSerializer):
    before = serializers.SerializerMethodField()
    after = serializers.SerializerMethodField()
    target_label = serializers.SerializerMethodField()

    class Meta:
        model = PendingAction
        fields = [
            "id",
            "kind",
            "target_type",
            "target_id",
            "target_label",
            "payload",
            "summary",
            "status",
            "expires_at",
            "decided_at",
            "result",
            "before",
            "after",
        ]

    def get_before(self, obj):
        payload = obj.payload or {}
        if obj.kind == PendingAction.Kind.MOVE_CANDIDATE_STAGE:
            return payload.get("from_stage")
        if obj.kind == PendingAction.Kind.UPDATE_CANDIDATE_FIELD:
            return payload.get("before")
        if obj.kind == PendingAction.Kind.SET_JOB_STATUS:
            return payload.get("from_status")
        return None

    def get_after(self, obj):
        payload = obj.payload or {}
        if obj.kind == PendingAction.Kind.MOVE_CANDIDATE_STAGE:
            return payload.get("to_stage")
        if obj.kind == PendingAction.Kind.UPDATE_CANDIDATE_FIELD:
            return payload.get("value")
        if obj.kind == PendingAction.Kind.SET_JOB_STATUS:
            return payload.get("status")
        if obj.kind == PendingAction.Kind.ADD_CANDIDATE_NOTE:
            return payload.get("note")
        return None

    def get_target_label(self, obj):
        if obj.target_type == "candidate":
            from apps.hiring.models import Candidate

            candidate = Candidate.objects.filter(id=obj.target_id).first()
            return candidate.full_name if candidate else f"Candidate {obj.target_id}"
        if obj.target_type == "job":
            from apps.hiring.models import Job

            job = Job.objects.filter(id=obj.target_id).first()
            return job.title if job else f"Job {obj.target_id}"
        return f"{obj.target_type} {obj.target_id}"


class MessageSerializer(serializers.ModelSerializer):
    pending_actions = serializers.SerializerMethodField()

    class Meta:
        model = Message
        fields = [
            "id",
            "role",
            "content",
            "citations",
            "tool_trace",
            "pending_actions",
            "known",
            "missing_info",
            "created_at",
        ]

    def get_pending_actions(self, obj):
        ids = obj.action_ids or []
        if not ids:
            return []
        return PendingActionSerializer(PendingAction.objects.filter(id__in=ids), many=True).data


class ConversationSerializer(serializers.ModelSerializer):
    message_count = serializers.IntegerField(source="messages.count", read_only=True)

    class Meta:
        model = Conversation
        fields = ["id", "title", "message_count", "created_at"]


class ConversationDetailSerializer(ConversationSerializer):
    messages = MessageSerializer(many=True, read_only=True)

    class Meta(ConversationSerializer.Meta):
        fields = ConversationSerializer.Meta.fields + ["messages"]

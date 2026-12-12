from django.db import transaction
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import can
from apps.accounts.throttles import AssistantMessageThrottle
from apps.assistant import approval
from apps.assistant.agent import run_turn
from apps.assistant.llm import ProviderUnavailable
from apps.assistant.models import Conversation, Message
from apps.assistant.serializers import (
    ConversationDetailSerializer,
    ConversationSerializer,
    MessageSerializer,
    PendingActionSerializer,
)


class ConversationViewSet(viewsets.ModelViewSet):
    serializer_class = ConversationSerializer
    http_method_names = ["get", "post", "head", "options"]

    def get_queryset(self):
        if not can(self.request.user, "assistant.ask"):
            raise PermissionDenied("Your role cannot use the assistant.")
        return Conversation.objects.filter(user=self.request.user).order_by("-created_at")

    def get_serializer_class(self):
        return ConversationDetailSerializer if self.action == "retrieve" else ConversationSerializer

    def perform_create(self, serializer):
        serializer.save(
            user=self.request.user,
            title=serializer.validated_data.get("title") or "New conversation",
        )

    def get_throttles(self):
        if self.action == "messages":
            return [AssistantMessageThrottle()]
        return super().get_throttles()

    @action(detail=True, methods=["post"])
    def messages(self, request, pk=None):
        conversation = self.get_object()
        content = str(request.data.get("content", "")).strip()
        if not content:
            raise ValidationError({"content": "Write a message first."})
        if len(content) > 4000:
            raise ValidationError({"content": "Keep messages under 4000 characters."})
        try:
            with transaction.atomic():
                user_message = Message.objects.create(
                    conversation=conversation, role=Message.Role.USER, content=content
                )
                if conversation.messages.count() == 1:
                    conversation.title = content[:80]
                    conversation.save()
                assistant_message = run_turn(conversation, content)
        except ProviderUnavailable as exc:
            response = Response(
                {
                    "detail": "The assistant could not reach the model. Try again.",
                    "code": "llm_unavailable",
                    "category": exc.code,
                    "retryable": exc.retryable,
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
            if exc.retryable:
                response["Retry-After"] = "5"
            return response
        return Response(
            {
                "user_message": MessageSerializer(user_message).data,
                "assistant_message": MessageSerializer(assistant_message).data,
            },
            status=status.HTTP_201_CREATED,
        )


class ApproveActionView(APIView):
    def post(self, request, action_id):
        if not can(request.user, "assistant.ask"):
            raise PermissionDenied("Your role cannot approve proposals.")
        action = approval.approve(action_id, request.user)
        return Response(PendingActionSerializer(action).data)


class RejectActionView(APIView):
    def post(self, request, action_id):
        if not can(request.user, "assistant.ask"):
            raise PermissionDenied("Your role cannot reject proposals.")
        action = approval.reject(action_id, request.user)
        return Response(PendingActionSerializer(action).data)

from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.assistant import views

router = DefaultRouter()
router.register("assistant/conversations", views.ConversationViewSet, basename="conversation")

urlpatterns = [
    path("assistant/actions/<int:action_id>/approve/", views.ApproveActionView.as_view()),
    path("assistant/actions/<int:action_id>/reject/", views.RejectActionView.as_view()),
    path("", include(router.urls)),
]

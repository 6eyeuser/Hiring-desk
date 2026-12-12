from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.hiring import views

router = DefaultRouter()
router.register("jobs", views.JobViewSet, basename="job")
router.register("candidates", views.CandidateViewSet, basename="candidate")
router.register("audit", views.AuditLogViewSet, basename="audit")

urlpatterns = [
    path("dashboard/summary/", views.DashboardSummaryView.as_view()),
    path("pipeline/", views.PipelineView.as_view(), name="pipeline"),
    path("", include(router.urls)),
]

from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.imports import views

router = DefaultRouter()
router.register("imports", views.ImportBatchViewSet, basename="import")

urlpatterns = [
    path(
        "imports/<int:pk>/report.csv",
        views.ImportBatchViewSet.as_view({"get": "report"}),
        name="import-report-csv",
    ),
    path("", include(router.urls)),
]

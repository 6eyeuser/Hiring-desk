from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.knowledge import views

router = DefaultRouter()
router.register("documents", views.DocumentViewSet, basename="document")

urlpatterns = [path("", include(router.urls))]

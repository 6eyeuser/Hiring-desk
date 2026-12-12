from django.conf import settings
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.models import User
from apps.accounts.permissions import can
from apps.accounts.serializers import MeSerializer, UserSerializer


class LoginView(APIView):
    permission_classes = [AllowAny]
    throttle_scope = "login"

    def post(self, request):
        email = str(request.data.get("email", "")).strip().lower()
        password = str(request.data.get("password", ""))
        user = User.objects.filter(email=email, is_active=True).first()
        if user is None or not user.check_password(password):
            return Response(
                {"detail": "Those credentials did not match.", "code": "invalid_credentials"},
                status=status.HTTP_401_UNAUTHORIZED,
            )
        refresh = RefreshToken.for_user(user)
        response = Response({"access": str(refresh.access_token), "user": MeSerializer(user).data})
        secure = not settings.DEBUG
        response.set_cookie(
            "refresh_token",
            str(refresh),
            httponly=True,
            samesite="Lax",
            secure=secure,
            max_age=60 * 60 * 24 * 7,
            path="/api/auth/",
        )
        return response


class RefreshView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        token = request.COOKIES.get("refresh_token")
        if not token:
            return Response({"detail": "No refresh token.", "code": "no_refresh_token"}, status=401)
        try:
            refresh = RefreshToken(token)
        except Exception:
            return Response(
                {"detail": "Refresh token is invalid.", "code": "invalid_token"}, status=401
            )
        return Response({"access": str(refresh.access_token)})


class LogoutView(APIView):
    def post(self, request):
        response = Response({"detail": "Signed out."})
        response.delete_cookie("refresh_token", path="/api/auth/")
        return response


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(MeSerializer(request.user).data)


class UserViewSet(viewsets.ModelViewSet):
    serializer_class = UserSerializer
    queryset = User.objects.order_by("full_name")
    http_method_names = ["get", "post", "patch", "head", "options"]

    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)
        if not can(request.user, "user.manage"):
            raise PermissionDenied("Only admins can manage users.")

    def get_queryset(self):
        return User.objects.order_by("full_name")

    @action(detail=False, methods=["get"], permission_classes=[IsAuthenticated])
    def me(self, request):
        return Response(MeSerializer(request.user).data)

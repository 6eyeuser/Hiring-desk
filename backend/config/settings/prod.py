import os
from pathlib import Path

from .base import *  # noqa: F403


def _env_list(name):
    """Read a comma-separated env var, dropping blanks and stray whitespace."""
    values = []
    for value in os.environ.get(name, "").split(","):
        value = value.strip().rstrip("/")
        if value:
            values.append(value)
    return values


DEBUG = False
SECRET_KEY = os.environ["SECRET_KEY"]
ALLOWED_HOSTS = [
    host.strip() for host in os.environ.get("ALLOWED_HOSTS", "").split(",") if host.strip()
]

DATABASES = {"default": dj_database_url.parse(os.environ["DATABASE_URL"], conn_max_age=600)}  # noqa: F405

CORS_ALLOWED_ORIGINS = _env_list("CORS_ALLOWED_ORIGINS")
CORS_ALLOW_CREDENTIALS = True
CSRF_TRUSTED_ORIGINS = _env_list("CSRF_TRUSTED_ORIGINS")

SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
SECURE_SSL_REDIRECT = True
SECURE_REDIRECT_EXEMPT = [r"^health$"]

MEDIA_ROOT = Path(os.environ.get("MEDIA_ROOT", str(BASE_DIR / "media")))  # noqa: F405

LLM_API_KEY = os.environ.get("LLM_API_KEY", "")
LLM_BASE_URL = os.environ.get("LLM_BASE_URL", LLM_BASE_URL)  # noqa: F405
LLM_MODEL = os.environ.get("LLM_MODEL", LLM_MODEL)  # noqa: F405
RETRIEVAL_MIN_SCORE = float(os.environ.get("RETRIEVAL_MIN_SCORE", RETRIEVAL_MIN_SCORE))  # noqa: F405
DEMO_PASSWORD = os.environ.get("DEMO_PASSWORD", "")

STATICFILES_STORAGE = "whitenoise.storage.CompressedManifestStaticFilesStorage"

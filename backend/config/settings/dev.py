import os

from .base import *  # noqa: F403

DEBUG = os.environ.get("DEBUG", "true").lower() == "true"
SECRET_KEY = os.environ.get("SECRET_KEY", "dev-only-insecure-key")
ALLOWED_HOSTS = [h for h in os.environ.get("ALLOWED_HOSTS", "*").split(",") if h]

DATABASES = {
    "default": dj_database_url.parse(  # noqa: F405
        os.environ.get("DATABASE_URL", "sqlite:///" + str(BASE_DIR / "db.sqlite3")),  # noqa: F405
        conn_max_age=600,
    )
}

if os.environ.get("LLM_API_KEY"):
    LLM_API_KEY = os.environ["LLM_API_KEY"]  # noqa: F405
LLM_BASE_URL = os.environ.get("LLM_BASE_URL", LLM_BASE_URL)  # noqa: F405
LLM_MODEL = os.environ.get("LLM_MODEL", LLM_MODEL)  # noqa: F405
LLM_MAX_TOKENS = int(os.environ.get("LLM_MAX_TOKENS", LLM_MAX_TOKENS))  # noqa: F405
RETRIEVAL_MIN_SCORE = float(os.environ.get("RETRIEVAL_MIN_SCORE", RETRIEVAL_MIN_SCORE))  # noqa: F405
DEMO_PASSWORD = os.environ.get("DEMO_PASSWORD", DEMO_PASSWORD)  # noqa: F405

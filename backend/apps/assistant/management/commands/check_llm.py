import json
import time

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from apps.assistant.llm import ProviderUnavailable, get_model


class Command(BaseCommand):
    help = "Send one tiny prompt to the configured chat model and report whether it answers."

    def add_arguments(self, parser):
        parser.add_argument("--json", action="store_true", help="Print the report as JSON.")

    def handle(self, *args, **options):
        as_json = options["json"]
        report = {
            "provider": "openai-compatible",
            "base_url": settings.LLM_BASE_URL,
            "model": settings.LLM_MODEL,
            "api_key": "set" if settings.LLM_API_KEY else "missing",
            "timeout_seconds": settings.LLM_TIMEOUT_SECONDS,
        }
        if not as_json:
            for key, value in report.items():
                self.stdout.write(f"{key}: {value}")

        if not settings.LLM_API_KEY:
            report.update(status="failed", category="missing_api_key", retryable=False)
            self._report(report, as_json)
            raise CommandError("LLM_API_KEY is not set; cannot check the provider.", returncode=2)

        started = time.monotonic()
        try:
            reply = get_model().complete(
                [{"role": "user", "content": "Reply with the single word OK."}], []
            )
        except ProviderUnavailable as exc:
            report.update(
                status="failed",
                category=exc.code,
                retryable=exc.retryable,
                detail=exc.detail[:300],
                elapsed_seconds=round(time.monotonic() - started, 2),
            )
            self._report(report, as_json)
            raise CommandError(f"LLM check failed: {exc.code}.", returncode=1) from exc
        report.update(
            status="ok",
            reply=(reply.content or "").strip()[:80],
            elapsed_seconds=round(time.monotonic() - started, 2),
        )
        self._report(report, as_json)

    def _report(self, report, as_json):
        if as_json:
            self.stdout.write(json.dumps(report))
        elif report["status"] == "ok":
            self.stdout.write(
                self.style.SUCCESS(
                    f"status: ok (reply {report['reply']!r} in {report['elapsed_seconds']}s)"
                )
            )
        else:
            self.stderr.write(
                f"status: failed (category {report['category']}, retryable {report['retryable']})"
            )

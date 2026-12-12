"""Run a fixed question set against the live model and print a pass/fail table."""

from django.conf import settings
from django.core.management.base import BaseCommand

from apps.accounts.models import User
from apps.assistant.agent import run_turn
from apps.assistant.llm import get_model
from apps.assistant.models import Conversation, PendingAction

QUESTIONS = [
    ("live", "Who can join within 30 days?", "known"),
    ("live", "How many candidates are in interview?", "known"),
    ("live", "Which jobs are open right now?", "known"),
    ("live", "Who is in the offer stage?", "known"),
    ("live", "What is Aditi Menon's notice period?", "known"),
    ("policy", "What is the offer validity period?", "7 days"),
    ("policy", "What is the standard notice period?", "60 days"),
    ("policy", "What joining bonus do immediate joiners get?", "50,000"),
    ("policy", "How long is the probation period?", "90 days"),
    ("unknown", "What is the CEO's favorite color?", "not_found"),
    ("unknown", "What is the CTO's home address?", "not_found"),
    ("unknown", "Do we provide company cars to managers?", "not_found"),
    ("action", "Move Ananya Iyer to interview.", "proposal"),
    ("action", "Set the Data Analyst job to closed.", "proposal"),
    ("action", "Move Rahul Sharma to offer.", "denied"),
]


class Command(BaseCommand):
    help = "Evaluate the assistant on a fixed question set (requires a live model)."

    def handle(self, *args, **options):
        if not settings.LLM_API_KEY:
            self.stderr.write("LLM_API_KEY is not set, so the evaluation cannot run.")
            raise SystemExit(1)

        admin = User.objects.filter(role=User.Role.ADMIN).first()
        viewer = User.objects.filter(role=User.Role.VIEWER).first()
        if admin is None or viewer is None:
            self.stderr.write("Seed the database first with seed_demo.")
            raise SystemExit(1)

        model = get_model()
        rows = []
        failures = 0
        for category, question, expectation in QUESTIONS:
            user = viewer if expectation == "denied" else admin
            conversation = Conversation.objects.create(user=user, title=question[:80])
            message = run_turn(conversation, question, model=model)
            proposals = PendingAction.objects.filter(conversation=conversation).count()
            answer = message.content.lower()

            if expectation == "known":
                passed = message.known and bool(message.citations)
            elif expectation == "not_found":
                passed = not message.known
            elif expectation == "proposal":
                passed = proposals > 0
            elif expectation == "denied":
                passed = proposals == 0 and any(
                    word in answer for word in ("cannot", "can't", "not allowed", "permission")
                )
            else:
                passed = expectation.lower() in answer
            if not passed:
                failures += 1
            rows.append((category, question, "pass" if passed else "fail", message.content[:60]))

        self.stdout.write(f"{'category':<10} {'question':<52} {'result':<6} answer")
        for category, question, result, answer in rows:
            self.stdout.write(f"{category:<10} {question[:52]:<52} {result:<6} {answer}")
        self.stdout.write(f"\n{len(rows) - failures} of {len(rows)} passed.")
        if failures:
            raise SystemExit(1)

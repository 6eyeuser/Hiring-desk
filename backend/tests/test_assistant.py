import json
from datetime import timedelta
from io import StringIO

import pytest
from django.core.management import call_command
from django.core.management.base import CommandError
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied, ValidationError

from apps.assistant import agent as agent_module
from apps.assistant import approval, grounding
from apps.assistant.agent import run_turn
from apps.assistant.llm import FakeChatModel, ModelReply, ProviderUnavailable, ToolCall
from apps.assistant.management.commands import check_llm
from apps.assistant.models import Conversation, Message, PendingAction
from apps.assistant.prompts import UNKNOWN_REPLY
from apps.assistant.tools import execute_tool
from apps.hiring.models import AuditLog, Candidate


def final(answer, citations=None, known=True):
    return ModelReply(
        content=json.dumps(
            {
                "answer": answer,
                "citations": citations or [],
                "known": known,
                "missing_info": None,
            }
        )
    )


def tool_call(name, arguments, call_id="call_1"):
    return ModelReply(tool_calls=[ToolCall(id=call_id, name=name, arguments=json.dumps(arguments))])


@pytest.fixture
def conversation(db, recruiter):
    return Conversation.objects.create(user=recruiter, title="Test")


@pytest.mark.django_db
def test_search_candidates_tool_filters_and_limits(conversation, candidate):
    result, _ = execute_tool(
        "search_candidates", json.dumps({"max_notice_days": 30}), conversation.user, conversation
    )
    assert result["count"] == 1
    assert result["results"][0]["source_id"] == f"candidate:{candidate.id}"

    result, _ = execute_tool(
        "search_candidates", json.dumps({"max_notice_days": 5}), conversation.user, conversation
    )
    assert result["results"] == []


@pytest.mark.django_db
def test_proposal_tool_does_not_write(conversation, candidate):
    result, _ = execute_tool(
        "propose_move_candidate_stage",
        json.dumps({"candidate_id": candidate.id, "to_stage": "offer"}),
        conversation.user,
        conversation,
    )
    assert result["status"] == "awaiting_user_approval"
    candidate.refresh_from_db()
    assert candidate.stage == Candidate.Stage.SCREENING
    assert PendingAction.objects.count() == 1


@pytest.mark.django_db
def test_proposal_rejects_unknown_field(conversation, candidate):
    result, _ = execute_tool(
        "propose_update_candidate_field",
        json.dumps({"candidate_id": candidate.id, "field": "email", "value": "hack@test.dev"}),
        conversation.user,
        conversation,
    )
    assert result["error"] == "invalid_arguments"
    assert PendingAction.objects.count() == 0


@pytest.mark.django_db
def test_viewer_proposal_is_denied(conversation, viewer, candidate):
    conversation.user = viewer
    conversation.save()
    result, _ = execute_tool(
        "propose_move_candidate_stage",
        json.dumps({"candidate_id": candidate.id, "to_stage": "offer"}),
        viewer,
        conversation,
    )
    assert result["error"] == "permission_denied"
    assert PendingAction.objects.count() == 0


def test_guard_collects_only_ids_returned_by_tools():
    trace = [{"name": "search_candidates", "result": {"results": [{"source_id": "candidate:1"}]}}]
    assert grounding.collect_source_ids(trace) == {"candidate:1"}


@pytest.mark.django_db
def test_guard_drops_citation_from_another_turn(candidate):
    trace = [
        {
            "name": "search_candidates",
            "result": {"results": [{"source_id": f"candidate:{candidate.id}"}]},
        }
    ]
    parsed = {
        "answer": "Ananya Iyer is in screening.",
        "citations": [
            {"source_id": f"candidate:{candidate.id}", "quote": "screening"},
            {"source_id": "candidate:999"},
        ],
        "known": True,
    }
    guarded = grounding.guard(parsed, trace, "Who is in screening?")
    assert guarded["known"] is True
    assert [c["source_id"] for c in guarded["citations"]] == [f"candidate:{candidate.id}"]
    assert guarded["citations"][0]["type"] == "candidate"


@pytest.mark.django_db
def test_guard_known_without_citations_becomes_unknown(candidate):
    trace = [{"name": "search_candidates", "result": {"results": []}}]
    parsed = {"answer": "There are 42 candidates.", "citations": [], "known": True}
    guarded = grounding.guard(parsed, trace, "How many candidates?")
    assert guarded["known"] is False
    assert guarded["answer"] == UNKNOWN_REPLY


def test_guard_requires_a_read_tool_for_questions():
    parsed = {"answer": "Sure, it is 60 days.", "citations": [], "known": False}
    guarded = grounding.guard(parsed, [], "What is the notice period?")
    assert guarded["known"] is False
    assert guarded["answer"] == UNKNOWN_REPLY


def test_guard_allows_small_talk_without_tools():
    parsed = {"answer": "Hi there.", "citations": [], "known": True}
    guarded = grounding.guard(parsed, [], "hello")
    assert guarded["answer"] == "Hi there."
    assert guarded["known"] is True


@pytest.mark.django_db
def test_guard_drops_answer_about_candidate_not_in_results(candidate, other_job):
    Candidate.objects.create(full_name="Meera Pillai", email="meera@test.dev", job=other_job)
    trace = [
        {
            "name": "search_candidates",
            "result": {
                "results": [
                    {"source_id": f"candidate:{candidate.id}", "full_name": candidate.full_name}
                ]
            },
        }
    ]
    parsed = {
        "answer": "Meera Pillai can join immediately.",
        "citations": [{"source_id": f"candidate:{candidate.id}"}],
        "known": True,
    }
    guarded = grounding.guard(parsed, trace, "Who can join soon?")
    assert guarded["answer"] == UNKNOWN_REPLY


@pytest.mark.django_db
def test_agent_loop_runs_tool_then_answers(conversation, candidate):
    model = FakeChatModel(
        [
            tool_call("search_candidates", {"text": "Ananya"}),
            final(
                "Ananya Iyer is in screening.",
                [{"source_id": f"candidate:{candidate.id}"}],
            ),
        ]
    )
    message = run_turn(conversation, "Where is Ananya Iyer?", model=model)
    assert message.known is True
    assert message.citations[0]["type"] == "candidate"
    assert message.tool_trace[0]["name"] == "search_candidates"


@pytest.mark.django_db
def test_agent_does_not_repeat_the_latest_user_message(conversation, recruiter, candidate):
    Message.objects.create(
        conversation=conversation, role=Message.Role.USER, content="Where is Ananya Iyer?"
    )
    model = FakeChatModel([tool_call("search_candidates", {}), final("Screening.", [])])
    run_turn(conversation, "Where is Ananya Iyer?", model=model)
    sent = model.calls[0]["messages"]
    user_messages = [message for message in sent if message["role"] == "user"]
    assert len(user_messages) == 1


@pytest.mark.django_db
def test_agent_loop_falls_back_after_max_steps(conversation, settings, candidate):
    settings.ASSISTANT_MAX_TOOL_STEPS = 3
    model = FakeChatModel([tool_call("search_candidates", {}) for _ in range(3)])
    message = run_turn(conversation, "Who is available?", model=model)
    assert message.known is False
    assert message.content == UNKNOWN_REPLY


@pytest.mark.django_db
def test_agent_loop_raises_instead_of_storing_a_provider_error(conversation):
    class BrokenModel:
        def complete(self, messages, tools):
            raise RuntimeError("provider down")

    with pytest.raises(ProviderUnavailable) as info:
        run_turn(conversation, "Hello", model=BrokenModel())
    assert info.value.code == "internal_error"
    assert not Message.objects.filter(conversation=conversation).exists()


@pytest.mark.django_db
def test_message_endpoint_reports_unavailable_and_rolls_back(
    recruiter_client, conversation, monkeypatch
):
    class BrokenModel:
        def complete(self, messages, tools):
            raise RuntimeError("provider down")

    monkeypatch.setattr(agent_module, "get_model", lambda: BrokenModel())
    response = recruiter_client.post(
        f"/api/assistant/conversations/{conversation.id}/messages/",
        {"content": "Who can join soon?"},
        format="json",
    )
    assert response.status_code == 503
    assert response.data["code"] == "llm_unavailable"
    assert response.data["category"] == "internal_error"
    assert response.data["retryable"] is True
    assert response["Retry-After"] == "5"
    assert conversation.messages.count() == 0
    assert not PendingAction.objects.exists()


@pytest.mark.django_db
def test_agent_ungrounded_answer_is_replaced(conversation):
    model = FakeChatModel(
        [tool_call("search_candidates", {}), final("Everyone can join tomorrow.", [])]
    )
    message = run_turn(conversation, "Who can join tomorrow?", model=model)
    assert message.content == UNKNOWN_REPLY
    assert message.known is False


@pytest.mark.django_db
def test_approval_moves_candidate_and_writes_audit(conversation, candidate, recruiter):
    result, _ = execute_tool(
        "propose_move_candidate_stage",
        json.dumps({"candidate_id": candidate.id, "to_stage": "offer"}),
        recruiter,
        conversation,
    )
    action = approval.approve(result["pending_action_id"], recruiter)
    assert action.status == PendingAction.Status.APPROVED
    candidate.refresh_from_db()
    assert candidate.stage == Candidate.Stage.OFFER
    assert AuditLog.objects.filter(
        action="candidate.stage_change", via=AuditLog.Via.ASSISTANT, actor=recruiter
    ).exists()


@pytest.mark.django_db
def test_approval_is_idempotent(conversation, candidate, recruiter):
    result, _ = execute_tool(
        "propose_move_candidate_stage",
        json.dumps({"candidate_id": candidate.id, "to_stage": "offer"}),
        recruiter,
        conversation,
    )
    approval.approve(result["pending_action_id"], recruiter)
    approval.approve(result["pending_action_id"], recruiter)
    assert AuditLog.objects.filter(action="candidate.stage_change").count() == 1


@pytest.mark.django_db
def test_approval_owner_only(conversation, candidate, recruiter, admin):
    result, _ = execute_tool(
        "propose_move_candidate_stage",
        json.dumps({"candidate_id": candidate.id, "to_stage": "offer"}),
        recruiter,
        conversation,
    )
    with pytest.raises(PermissionDenied):
        approval.approve(result["pending_action_id"], admin)


@pytest.mark.django_db
def test_expired_action_cannot_be_approved(conversation, candidate, recruiter):
    result, _ = execute_tool(
        "propose_move_candidate_stage",
        json.dumps({"candidate_id": candidate.id, "to_stage": "offer"}),
        recruiter,
        conversation,
    )
    action = PendingAction.objects.get(id=result["pending_action_id"])
    action.expires_at = timezone.now() - timedelta(minutes=1)
    action.save()
    with pytest.raises(ValidationError):
        approval.approve(action.id, recruiter)
    action.refresh_from_db()
    assert action.status == PendingAction.Status.EXPIRED


@pytest.mark.django_db
def test_approval_rechecks_permission(conversation, candidate, recruiter, other_job):
    result, _ = execute_tool(
        "propose_move_candidate_stage",
        json.dumps({"candidate_id": candidate.id, "to_stage": "offer"}),
        recruiter,
        conversation,
    )
    candidate.job = other_job
    candidate.save()
    with pytest.raises(PermissionDenied):
        approval.approve(result["pending_action_id"], recruiter)
    candidate.refresh_from_db()
    assert candidate.stage == Candidate.Stage.SCREENING


@pytest.mark.django_db
def test_stale_from_stage_fails(conversation, candidate, recruiter):
    result, _ = execute_tool(
        "propose_move_candidate_stage",
        json.dumps({"candidate_id": candidate.id, "to_stage": "offer"}),
        recruiter,
        conversation,
    )
    candidate.stage = Candidate.Stage.INTERVIEW
    candidate.save()
    with pytest.raises(ValidationError):
        approval.approve(result["pending_action_id"], recruiter)
    candidate.refresh_from_db()
    assert candidate.stage == Candidate.Stage.INTERVIEW


@pytest.mark.django_db
def test_viewer_can_never_approve(conversation, candidate, viewer):
    action = PendingAction.objects.create(
        user=viewer,
        conversation=conversation,
        kind=PendingAction.Kind.MOVE_CANDIDATE_STAGE,
        target_type="candidate",
        target_id=candidate.id,
        payload={"from_stage": candidate.stage, "to_stage": "offer"},
        summary="Move Ananya Iyer to offer",
    )
    with pytest.raises(PermissionDenied):
        approval.approve(action.id, viewer)


@pytest.mark.django_db
def test_reject_writes_nothing(conversation, candidate, recruiter):
    result, _ = execute_tool(
        "propose_move_candidate_stage",
        json.dumps({"candidate_id": candidate.id, "to_stage": "offer"}),
        recruiter,
        conversation,
    )
    approval.reject(result["pending_action_id"], recruiter)
    candidate.refresh_from_db()
    assert candidate.stage == Candidate.Stage.SCREENING
    assert not AuditLog.objects.filter(via=AuditLog.Via.ASSISTANT).exists()


@pytest.mark.django_db
def test_check_llm_reports_success(settings, monkeypatch):
    settings.LLM_API_KEY = "test-key"
    monkeypatch.setattr(check_llm, "get_model", lambda: FakeChatModel([ModelReply(content="OK")]))
    out = StringIO()
    call_command("check_llm", stdout=out)
    assert "status: ok" in out.getvalue()


@pytest.mark.django_db
def test_check_llm_reports_a_failed_category(settings, monkeypatch):
    settings.LLM_API_KEY = "test-key"

    class BrokenModel:
        def complete(self, messages, tools):
            raise ProviderUnavailable("timeout", "took too long", retryable=True)

    monkeypatch.setattr(check_llm, "get_model", lambda: BrokenModel())
    with pytest.raises(CommandError):
        call_command("check_llm", stdout=StringIO())
    out = StringIO()
    with pytest.raises(CommandError):
        call_command("check_llm", stdout=out, json=True)
    report = json.loads(out.getvalue())
    assert report["status"] == "failed"
    assert report["category"] == "timeout"
    assert report["retryable"] is True


@pytest.mark.django_db
def test_check_llm_refuses_without_an_api_key(settings):
    settings.LLM_API_KEY = ""
    with pytest.raises(CommandError):
        call_command("check_llm", stdout=StringIO())

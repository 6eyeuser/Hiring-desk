"""The turn loop: call the model, run tools, then guard the final answer."""

import json
import logging

from django.conf import settings

from apps.assistant.grounding import guard
from apps.assistant.llm import ProviderUnavailable, get_model
from apps.assistant.models import Message, PendingAction
from apps.assistant.prompts import SYSTEM_PROMPT
from apps.assistant.tools import execute_tool, tool_schemas

logger = logging.getLogger(__name__)

MAX_PENDING_ACTIONS = 5


def _history(conversation) -> list[dict]:
    messages = conversation.messages.filter(
        role__in=[Message.Role.USER, Message.Role.ASSISTANT]
    ).order_by("-created_at")[:12]
    ordered = list(reversed(messages))
    return [{"role": m.role, "content": m.content} for m in ordered if m.content]


def _parse_final(content: str) -> dict | None:
    content = (content or "").strip()
    if not content:
        return None
    start = content.find("{")
    end = content.rfind("}")
    if start == -1 or end == -1 or end <= start:
        return None
    try:
        parsed = json.loads(content[start : end + 1])
    except json.JSONDecodeError:
        return None
    return parsed if isinstance(parsed, dict) else None


def run_turn(conversation, question, model=None):
    model = model or get_model()
    messages = [{"role": "system", "content": SYSTEM_PROMPT}]
    history = _history(conversation)
    if history and history[-1]["role"] == "user" and history[-1]["content"] == question:
        history.pop()
    messages.extend(history)
    messages.append({"role": "user", "content": question})

    trace: list[dict] = []
    action_ids: list[int] = []
    tool_schemas_payload = tool_schemas()
    final_content = ""

    try:
        for _ in range(settings.ASSISTANT_MAX_TOOL_STEPS):
            reply = model.complete(messages, tool_schemas_payload)
            if not reply.tool_calls:
                final_content = reply.content
                break
            assistant_calls = []
            for call in reply.tool_calls:
                assistant_calls.append(
                    {
                        "id": call.id,
                        "type": "function",
                        "function": {"name": call.name, "arguments": call.arguments},
                    }
                )
            messages.append(
                {"role": "assistant", "content": reply.content or "", "tool_calls": assistant_calls}
            )
            for call in reply.tool_calls:
                args = {}
                if len(action_ids) >= MAX_PENDING_ACTIONS and call.name.startswith("propose_"):
                    result = {
                        "error": "limit_reached",
                        "message": "Too many proposals in one turn.",
                    }
                else:
                    result, args = execute_tool(
                        call.name, call.arguments, conversation.user, conversation
                    )
                if result.get("pending_action_id"):
                    action_ids.append(result["pending_action_id"])
                trace.append({"name": call.name, "arguments": args, "result": result})
                messages.append(
                    {
                        "role": "tool",
                        "tool_call_id": call.id,
                        "content": json.dumps(result)[:12000],
                    }
                )
        else:
            final_content = ""
    except ProviderUnavailable:
        raise
    except Exception as exc:
        logger.exception("Assistant turn failed for conversation %s", conversation.id)
        raise ProviderUnavailable("internal_error", str(exc), retryable=True) from exc

    parsed = _parse_final(final_content)
    if parsed is None:
        parsed = {
            "answer": "I don't know. I could not find this in your candidates, jobs, or uploaded documents.",
            "citations": [],
            "known": False,
            "missing_info": "The model did not return a usable answer.",
        }
    safe = guard(parsed, trace, question)

    action = PendingAction.objects.filter(id=action_ids[0]).first() if action_ids else None
    assistant_message = Message.objects.create(
        conversation=conversation,
        role=Message.Role.ASSISTANT,
        content=safe["answer"],
        citations=safe["citations"],
        tool_trace=trace,
        action_ids=action_ids,
        pending_action=action,
        known=safe["known"],
        missing_info=safe["missing_info"] or "",
    )
    return assistant_message

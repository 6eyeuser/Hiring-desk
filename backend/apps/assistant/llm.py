"""Provider abstraction for the chat model.

Swapping providers is a settings change: anything that speaks the OpenAI
chat-completions shape works through OpenAICompatibleModel.
"""

import json
import logging
import time
from dataclasses import dataclass, field
from typing import Protocol

from django.conf import settings

logger = logging.getLogger(__name__)


class ProviderUnavailable(Exception):
    """The chat provider could not answer this turn."""

    def __init__(self, code: str, detail: str = "", retryable: bool = True):
        self.code = code
        self.detail = detail
        self.retryable = retryable
        super().__init__(detail or code)


@dataclass
class ToolCall:
    id: str
    name: str
    arguments: str


@dataclass
class ModelReply:
    content: str = ""
    tool_calls: list[ToolCall] = field(default_factory=list)


class ChatModel(Protocol):
    def complete(self, messages: list[dict], tools: list[dict]) -> ModelReply: ...


RETRY_DELAYS = (2, 5)


class OpenAICompatibleModel:
    def __init__(self, base_url=None, api_key=None, model=None, timeout=None, max_tokens=None):
        from openai import OpenAI

        self.client = OpenAI(
            base_url=base_url or settings.LLM_BASE_URL,
            api_key=api_key or settings.LLM_API_KEY or "not-set",
            timeout=timeout or settings.LLM_TIMEOUT_SECONDS,
        )
        self.model = model or settings.LLM_MODEL
        self.max_tokens = max_tokens or settings.LLM_MAX_TOKENS

    def _create(self, kwargs):
        from openai import (
            APIConnectionError,
            APITimeoutError,
            AuthenticationError,
            BadRequestError,
            InternalServerError,
            OpenAIError,
            PermissionDeniedError,
            RateLimitError,
        )

        retryable = {
            RateLimitError: "rate_limited",
            APITimeoutError: "timeout",
            APIConnectionError: "connection_error",
            InternalServerError: "server_error",
        }
        permanent = {
            AuthenticationError: "authentication_failed",
            PermissionDeniedError: "permission_denied",
        }
        for attempt, delay in enumerate((*RETRY_DELAYS, None), start=1):
            try:
                return self.client.chat.completions.create(**kwargs)
            except tuple(retryable) as exc:
                code = retryable[type(exc)]
                if delay is None:
                    logger.warning("LLM unavailable (%s) after %s attempts: %s", code, attempt, exc)
                    raise ProviderUnavailable(code, str(exc), retryable=True) from exc
                logger.info("LLM %s on attempt %s; retrying in %ss", code, attempt, delay)
                time.sleep(delay)
            except tuple(permanent) as exc:
                code = permanent[type(exc)]
                logger.warning("LLM rejected the request (%s): %s", code, exc)
                raise ProviderUnavailable(code, str(exc), retryable=False) from exc
            except BadRequestError:
                raise
            except OpenAIError as exc:
                logger.warning("LLM request failed (%s): %s", type(exc).__name__, exc)
                raise ProviderUnavailable("provider_error", str(exc), retryable=False) from exc

    def complete(self, messages: list[dict], tools: list[dict]) -> ModelReply:
        from openai import BadRequestError

        kwargs = {
            "model": self.model,
            "messages": messages,
            "temperature": 0.1,
            "max_tokens": self.max_tokens,
        }
        if tools:
            kwargs["tools"] = tools
            kwargs["tool_choice"] = "auto"
        try:
            response = self._create(kwargs)
        except BadRequestError as exc:
            # Groq rejects a whole request when the model generates a tool call it
            # cannot validate, and asking for tool_choice="none" can be rejected
            # again when the model insists on calling one. Retry that step with no
            # tools at all so the gathered context still becomes an answer.
            if "tools" not in kwargs:
                raise ProviderUnavailable("bad_request", str(exc), retryable=False) from exc
            # Malformed tool calls are often a single bad sample, so try the same
            # request once more before giving up on tools for this step.
            logger.info("LLM rejected the tool call (%s); retrying", exc)
            try:
                response = self._create(kwargs)
            except BadRequestError:
                logger.info("LLM rejected the tool call twice; retrying without tools")
                fallback = dict(kwargs)
                fallback.pop("tools", None)
                fallback.pop("tool_choice", None)
                fallback["messages"] = [
                    *messages,
                    {
                        "role": "system",
                        "content": (
                            "Tool use is unavailable for this step. Reply with the final "
                            "JSON answer now and do not emit any tool calls."
                        ),
                    },
                ]
                try:
                    response = self._create(fallback)
                except BadRequestError as retry_exc:
                    raise ProviderUnavailable(
                        "bad_request", str(retry_exc), retryable=False
                    ) from retry_exc
        message = response.choices[0].message
        calls = [
            ToolCall(id=call.id, name=call.function.name, arguments=call.function.arguments)
            for call in (message.tool_calls or [])
        ]
        return ModelReply(content=message.content or "", tool_calls=calls)


class FakeChatModel:
    """Scripted model used by tests and by the offline demo."""

    def __init__(self, replies):
        self.replies = list(replies)
        self.calls = []

    def complete(self, messages: list[dict], tools: list[dict]) -> ModelReply:
        self.calls.append({"messages": messages, "tools": tools})
        if not self.replies:
            return ModelReply(
                content=json.dumps(
                    {
                        "answer": "I don't know.",
                        "citations": [],
                        "known": False,
                        "missing_info": "No scripted reply.",
                    }
                )
            )
        reply = self.replies.pop(0)
        return reply if isinstance(reply, ModelReply) else ModelReply(content=reply)


def get_model() -> ChatModel:
    return OpenAICompatibleModel()

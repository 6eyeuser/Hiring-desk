from rest_framework.throttling import ScopedRateThrottle


class AssistantMessageThrottle(ScopedRateThrottle):
    scope = "assistant"

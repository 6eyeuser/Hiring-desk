"""Shape every API error as {"detail": "...", "code": "..."}."""

from rest_framework.exceptions import APIException
from rest_framework.views import exception_handler


def api_exception_handler(exc, context):
    response = exception_handler(exc, context)
    if response is None:
        return None
    detail = response.data
    code = getattr(exc, "default_code", "error")
    if isinstance(detail, dict):
        if "detail" in detail:
            message = str(detail["detail"])
        else:
            first_field, first_value = next(iter(detail.items()))
            message = (
                f"{first_field}: {first_value[0] if isinstance(first_value, list) else first_value}"
            )
        code = detail.get("code", code) if isinstance(detail.get("code"), str) else code
    elif isinstance(detail, list):
        message = str(detail[0]) if detail else "Request failed"
    else:
        message = str(detail)
    response.data = {"detail": message, "code": code}
    return response


class Conflict(APIException):
    status_code = 409
    default_detail = "That action conflicts with the current state."
    default_code = "conflict"

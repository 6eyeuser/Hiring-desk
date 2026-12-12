"""Tool functions the agent may call.

Read tools execute immediately and respect the same role rules as the REST
API. Proposal tools never write candidate or job data; they only create a
pending action that a human must approve.
"""

import json
from dataclasses import dataclass

from django.db.models import Count

from apps.accounts.permissions import can
from apps.hiring.models import Candidate, Job
from apps.knowledge.retrieval import search as search_documents

MAX_TOOL_STEPS = 25


def _candidate_summary(candidate) -> dict:
    return {
        "source_id": f"candidate:{candidate.id}",
        "id": candidate.id,
        "full_name": candidate.full_name,
        "job": candidate.job.title if candidate.job else None,
        "stage": candidate.stage,
        "skills": candidate.skills,
        "experience_years": str(candidate.experience_years)
        if candidate.experience_years is not None
        else None,
        "notice_period_days": candidate.notice_period_days,
        "location": candidate.location,
    }


def _job_summary(job) -> dict:
    return {
        "source_id": f"job:{job.id}",
        "id": job.id,
        "title": job.title,
        "department": job.department,
        "location": job.location,
        "status": job.status,
        "openings": job.openings,
        "owner": job.owner.full_name if job.owner else None,
    }


def search_candidates(user, conversation, args) -> dict:
    queryset = Candidate.objects.select_related("job")
    stage = args.get("stage")
    if stage:
        queryset = queryset.filter(stage=stage)
    if args.get("job_id"):
        queryset = queryset.filter(job_id=args["job_id"])
    if args.get("min_experience") is not None:
        queryset = queryset.filter(experience_years__gte=args["min_experience"])
    if args.get("max_notice_days") is not None:
        queryset = queryset.filter(notice_period_days__lte=args["max_notice_days"])
    if args.get("text"):
        queryset = queryset.filter(full_name__icontains=args["text"])
    for skill in args.get("skills") or []:
        queryset = queryset.filter(skills__icontains=str(skill).lower())
    limit = min(int(args.get("limit", 25)), 25)
    candidates = list(queryset[:limit])
    return {"results": [_candidate_summary(c) for c in candidates], "count": queryset.count()}


def get_candidate(user, conversation, args) -> dict:
    candidate = Candidate.objects.select_related("job").filter(id=args.get("candidate_id")).first()
    if candidate is None:
        return {"error": "not_found", "message": "No candidate with that id."}
    data = _candidate_summary(candidate)
    data.update(
        {
            "email": candidate.email,
            "phone": candidate.phone,
            "expected_salary": candidate.expected_salary,
            "source": candidate.source,
            "notes": candidate.notes,
            "recent_stage_events": [
                {
                    "from_stage": event.from_stage,
                    "to_stage": event.to_stage,
                    "at": event.created_at.isoformat(),
                }
                for event in candidate.stage_events.all()[:5]
            ],
        }
    )
    return {"results": [data]}


def list_jobs(user, conversation, args) -> dict:
    queryset = Job.objects.select_related("owner")
    if args.get("status"):
        queryset = queryset.filter(status=args["status"])
    limit = min(int(args.get("limit", 20)), 25)
    jobs = list(queryset[:limit])
    return {"results": [_job_summary(job) for job in jobs], "count": queryset.count()}


def get_job(user, conversation, args) -> dict:
    job = Job.objects.select_related("owner").filter(id=args.get("job_id")).first()
    if job is None:
        return {"error": "not_found", "message": "No job with that id."}
    counts = {
        row["stage"]: row["count"]
        for row in job.candidates.values("stage").annotate(count=Count("id"))
    }
    data = _job_summary(job)
    data["description"] = job.description
    data["required_skills"] = job.required_skills
    data["stage_counts"] = counts
    return {"results": [data]}


def pipeline_summary(user, conversation, args) -> dict:
    queryset = Candidate.objects.all()
    source_id = "pipeline:all"
    if args.get("job_id"):
        queryset = queryset.filter(job_id=args["job_id"])
        source_id = f"pipeline:job:{args['job_id']}"
    counts = {
        row["stage"]: row["count"] for row in queryset.values("stage").annotate(count=Count("id"))
    }
    return {"source_id": source_id, "counts": counts, "total": queryset.count()}


def search_documents_tool(user, conversation, args) -> dict:
    hits = search_documents(str(args.get("query", "")), k=min(int(args.get("limit", 5)), 5))
    return {
        "results": [
            {
                "source_id": hit.source_id,
                "title": hit.title,
                "page": hit.page,
                "heading": hit.heading,
                "text": hit.text,
                "score": hit.score,
            }
            for hit in hits
        ],
        "count": len(hits),
    }


def _create_action(
    user, conversation, kind, target_type, target_id, payload, summary, can_action, obj
):
    if not can(user, can_action, obj):
        return {"error": "permission_denied", "message": "Your role does not allow this change."}
    from apps.assistant.models import PendingAction

    action = PendingAction.objects.create(
        user=user,
        conversation=conversation,
        kind=kind,
        target_type=target_type,
        target_id=target_id,
        payload=payload,
        summary=summary[:240],
    )
    return {
        "pending_action_id": action.id,
        "status": "awaiting_user_approval",
        "summary": action.summary,
    }


ALLOWED_UPDATE_FIELDS = {"phone", "location", "notice_period_days", "expected_salary", "skills"}


def propose_move_candidate_stage(user, conversation, args) -> dict:
    candidate = Candidate.objects.filter(id=args.get("candidate_id")).first()
    if candidate is None:
        return {"error": "not_found", "message": "No candidate with that id."}
    to_stage = args.get("to_stage")
    if to_stage not in Candidate.Stage.values:
        return {"error": "invalid_arguments", "message": "Unknown stage."}
    summary = f"Move {candidate.full_name} from {candidate.stage} to {to_stage}"
    return _create_action(
        user,
        conversation,
        "move_candidate_stage",
        "candidate",
        candidate.id,
        {"from_stage": candidate.stage, "to_stage": to_stage, "reason": args.get("reason", "")},
        summary,
        "candidate.move_stage",
        candidate,
    )


def propose_update_candidate_field(user, conversation, args) -> dict:
    candidate = Candidate.objects.filter(id=args.get("candidate_id")).first()
    if candidate is None:
        return {"error": "not_found", "message": "No candidate with that id."}
    field = args.get("field")
    if field not in ALLOWED_UPDATE_FIELDS:
        return {
            "error": "invalid_arguments",
            "message": f"Field '{field}' cannot be updated by the assistant.",
        }
    value = args.get("value")
    before = getattr(candidate, field)
    if field in {"notice_period_days", "expected_salary"}:
        try:
            value = int(value)
        except (TypeError, ValueError):
            return {"error": "invalid_arguments", "message": f"{field} must be a number."}
    if field == "skills":
        if not isinstance(value, list):
            return {"error": "invalid_arguments", "message": "skills must be a list."}
    summary = f"Update {candidate.full_name}'s {field.replace('_', ' ')} to {value}"
    return _create_action(
        user,
        conversation,
        "update_candidate_field",
        "candidate",
        candidate.id,
        {"field": field, "before": str(before) if before is not None else None, "value": value},
        summary,
        "candidate.update",
        candidate,
    )


def propose_add_candidate_note(user, conversation, args) -> dict:
    candidate = Candidate.objects.filter(id=args.get("candidate_id")).first()
    if candidate is None:
        return {"error": "not_found", "message": "No candidate with that id."}
    note = str(args.get("note", "")).strip()
    if not note:
        return {"error": "invalid_arguments", "message": "The note is empty."}
    return _create_action(
        user,
        conversation,
        "add_candidate_note",
        "candidate",
        candidate.id,
        {"note": note},
        f"Add a note to {candidate.full_name}: {note[:80]}",
        "candidate.update",
        candidate,
    )


def propose_set_job_status(user, conversation, args) -> dict:
    job = Job.objects.filter(id=args.get("job_id")).first()
    if job is None:
        return {"error": "not_found", "message": "No job with that id."}
    status = args.get("status")
    if status not in Job.Status.values:
        return {"error": "invalid_arguments", "message": "Unknown job status."}
    return _create_action(
        user,
        conversation,
        "set_job_status",
        "job",
        job.id,
        {"from_status": job.status, "status": status},
        f"Set {job.title} to {status}",
        "job.update",
        job,
    )


# Optional properties also accept null: some OpenAI-compatible providers validate
# tool arguments strictly and reject an explicit null that the model sends for a
# field it chose to omit.
OPT_INT = ["integer", "null"]
OPT_NUMBER = ["number", "null"]


@dataclass
class Tool:
    name: str
    description: str
    parameters: dict
    handler: object


TOOLS = [
    Tool(
        "search_candidates",
        "Search candidates with optional filters. Use for questions about who fits a role or can join soon.",
        {
            "type": "object",
            "properties": {
                "stage": {"type": "string", "enum": list(Candidate.Stage.values)},
                "job_id": {"type": OPT_INT},
                "skills": {"type": "array", "items": {"type": "string"}},
                "min_experience": {"type": OPT_NUMBER},
                "max_notice_days": {"type": OPT_INT},
                "text": {"type": "string"},
                "limit": {"type": OPT_INT, "maximum": 25},
            },
        },
        search_candidates,
    ),
    Tool(
        "get_candidate",
        "Fetch one candidate with their recent stage history.",
        {
            "type": "object",
            "properties": {"candidate_id": {"type": "integer"}},
            "required": ["candidate_id"],
        },
        get_candidate,
    ),
    Tool(
        "list_jobs",
        "List jobs, optionally filtered by status.",
        {
            "type": "object",
            "properties": {
                "status": {"type": "string", "enum": list(Job.Status.values)},
                "limit": {"type": OPT_INT, "maximum": 25},
            },
        },
        list_jobs,
    ),
    Tool(
        "get_job",
        "Fetch one job with its stage counts.",
        {"type": "object", "properties": {"job_id": {"type": "integer"}}, "required": ["job_id"]},
        get_job,
    ),
    Tool(
        "pipeline_summary",
        "Count candidates per stage, optionally for one job.",
        {"type": "object", "properties": {"job_id": {"type": OPT_INT}}},
        pipeline_summary,
    ),
    Tool(
        "search_documents",
        "Search uploaded policy and job documents. Use for notice periods, leave, offers, bonuses and other policy questions.",
        {
            "type": "object",
            "properties": {
                "query": {"type": "string"},
                "limit": {"type": OPT_INT, "maximum": 5},
            },
            "required": ["query"],
        },
        search_documents_tool,
    ),
    Tool(
        "propose_move_candidate_stage",
        "Propose moving a candidate to another stage. Nothing changes until the user approves.",
        {
            "type": "object",
            "properties": {
                "candidate_id": {"type": "integer"},
                "to_stage": {"type": "string", "enum": list(Candidate.Stage.values)},
                "reason": {"type": "string"},
            },
            "required": ["candidate_id", "to_stage"],
        },
        propose_move_candidate_stage,
    ),
    Tool(
        "propose_update_candidate_field",
        "Propose updating one allowed candidate field. Nothing changes until the user approves.",
        {
            "type": "object",
            "properties": {
                "candidate_id": {"type": "integer"},
                "field": {"type": "string", "enum": sorted(ALLOWED_UPDATE_FIELDS)},
                "value": {},
            },
            "required": ["candidate_id", "field", "value"],
        },
        propose_update_candidate_field,
    ),
    Tool(
        "propose_add_candidate_note",
        "Propose adding a note to a candidate. Nothing changes until the user approves.",
        {
            "type": "object",
            "properties": {"candidate_id": {"type": "integer"}, "note": {"type": "string"}},
            "required": ["candidate_id", "note"],
        },
        propose_add_candidate_note,
    ),
    Tool(
        "propose_set_job_status",
        "Propose changing a job's status. Nothing changes until the user approves.",
        {
            "type": "object",
            "properties": {
                "job_id": {"type": "integer"},
                "status": {"type": "string", "enum": list(Job.Status.values)},
            },
            "required": ["job_id", "status"],
        },
        propose_set_job_status,
    ),
]

TOOLS_BY_NAME = {tool.name: tool for tool in TOOLS}
READ_TOOLS = {
    "search_candidates",
    "get_candidate",
    "list_jobs",
    "get_job",
    "pipeline_summary",
    "search_documents",
}


def tool_schemas() -> list[dict]:
    return [
        {
            "type": "function",
            "function": {"name": t.name, "description": t.description, "parameters": t.parameters},
        }
        for t in TOOLS
    ]


def execute_tool(name: str, arguments: str, user, conversation) -> tuple[dict, dict]:
    tool = TOOLS_BY_NAME.get(name)
    if tool is None:
        return {"error": "unknown_tool", "message": f"No tool named {name}."}, {}
    try:
        args = json.loads(arguments or "{}")
    except json.JSONDecodeError:
        return {"error": "invalid_arguments", "message": "Arguments were not valid JSON."}, {}
    if not isinstance(args, dict):
        return {"error": "invalid_arguments", "message": "Arguments must be an object."}, {}
    try:
        result = tool.handler(user, conversation, args)
    except (TypeError, ValueError) as error:
        return {"error": "invalid_arguments", "message": str(error)}, args
    return result, args

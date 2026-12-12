"""Deterministic checks that keep the assistant honest."""

import re

from apps.assistant.prompts import SMALL_TALK_PATTERNS, UNKNOWN_REPLY
from apps.hiring.models import Candidate, Job


def is_small_talk(question: str) -> bool:
    text = question.strip().lower()
    return any(re.search(pattern, text) for pattern in SMALL_TALK_PATTERNS)


def collect_source_ids(trace: list[dict]) -> set[str]:
    ids: set[str] = set()
    for entry in trace:
        result = entry.get("result") or {}
        if result.get("source_id"):
            ids.add(result["source_id"])
        for item in result.get("results") or []:
            if item.get("source_id"):
                ids.add(item["source_id"])
    return ids


def _candidate_names_in_trace(trace: list[dict]) -> set[str]:
    names = set()
    candidate_ids = []
    for entry in trace:
        result = entry.get("result") or {}
        for item in result.get("results") or []:
            source_id = item.get("source_id") or ""
            if not source_id.startswith("candidate:"):
                continue
            if item.get("full_name"):
                names.add(item["full_name"].lower())
            else:
                candidate_ids.append(source_id.split(":", 1)[1])
    if candidate_ids:
        for name in Candidate.objects.filter(id__in=candidate_ids).values_list(
            "full_name", flat=True
        ):
            names.add(name.lower())
    return names


def mentions_unknown_candidate(answer: str, trace: list[dict]) -> bool:
    allowed = _candidate_names_in_trace(trace)
    answer_lower = answer.lower()
    known_names = Candidate.objects.values_list("full_name", flat=True)
    for name in known_names:
        if len(name.split()) < 2:
            continue
        if name.lower() in answer_lower and name.lower() not in allowed:
            return True
    return False


def resolve_citation(source_id: str) -> dict | None:
    if source_id.startswith("candidate:"):
        candidate = Candidate.objects.filter(id=source_id.split(":", 1)[1]).first()
        if candidate is None:
            return None
        return {
            "source_id": source_id,
            "type": "candidate",
            "label": candidate.full_name,
            "route": f"/candidates?candidate={candidate.id}",
        }
    if source_id.startswith("job:"):
        job = Job.objects.filter(id=source_id.split(":", 1)[1]).first()
        if job is None:
            return None
        return {
            "source_id": source_id,
            "type": "job",
            "label": job.title,
            "route": f"/jobs/{job.id}",
        }
    if source_id.startswith("pipeline:"):
        return {
            "source_id": source_id,
            "type": "pipeline",
            "label": "Pipeline summary",
            "route": "/pipeline",
        }
    if source_id.startswith("doc:"):
        from apps.knowledge.models import DocumentChunk

        match = re.match(r"doc:(\d+)#chunk:(\d+)", source_id)
        if not match:
            return None
        chunk = DocumentChunk.objects.select_related("document").filter(id=match.group(2)).first()
        if chunk is None:
            return None
        page_label = f", page {chunk.page}" if chunk.page else ""
        return {
            "source_id": source_id,
            "type": "document",
            "label": f"{chunk.document.title}{page_label}",
            "route": f"/documents?document={chunk.document_id}&chunk={chunk.ordinal}",
            "chunk_ordinal": chunk.ordinal,
            "document_id": chunk.document_id,
        }
    return None


def guard(parsed: dict, trace: list[dict], question: str) -> dict:
    """Return a safe final payload: {answer, citations, known, missing_info}."""
    answer = str(parsed.get("answer") or "").strip()
    known = bool(parsed.get("known", True))
    missing_info = parsed.get("missing_info") or ""
    valid_ids = collect_source_ids(trace)
    raw_citations = parsed.get("citations") or []
    citations = []
    seen = set()
    for citation in raw_citations:
        if not isinstance(citation, dict):
            continue
        source_id = citation.get("source_id")
        if source_id not in valid_ids or source_id in seen:
            continue
        resolved = resolve_citation(source_id)
        if resolved is None:
            continue
        seen.add(source_id)
        if citation.get("quote"):
            resolved["quote"] = str(citation["quote"])[:300]
        citations.append(resolved)

    read_tool_used = any(
        entry.get("name")
        in {
            "search_candidates",
            "get_candidate",
            "list_jobs",
            "get_job",
            "pipeline_summary",
            "search_documents",
        }
        for entry in trace
    )

    small_talk = is_small_talk(question)
    ungrounded = (
        (known and not citations and not small_talk)
        or (not read_tool_used and not small_talk)
        or (answer and not small_talk and mentions_unknown_candidate(answer, trace))
    )
    if ungrounded or not answer:
        return {
            "answer": UNKNOWN_REPLY,
            "citations": [],
            "known": False,
            "missing_info": missing_info or "No supporting tool results were found.",
        }
    return {
        "answer": answer,
        "citations": citations,
        "known": known,
        "missing_info": missing_info,
    }

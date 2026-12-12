# API

Base path `/api/`. All requests and responses are JSON unless noted. Errors look like:

```json
{ "detail": "Your role does not allow that action.", "code": "permission_denied" }
```

List endpoints accept `?page=` and `?page_size=` (default 20, max 100) and return:

```json
{ "count": 40, "next": null, "previous": null, "results": [] }
```

## Auth

### POST /auth/login/

```json
{ "email": "recruiter@hiringdesk.dev", "password": "hiringdesk123" }
```

```json
{
  "access": "eyJhbGciOi...",
  "user": {
    "id": 2,
    "email": "recruiter@hiringdesk.dev",
    "full_name": "Riya Kapoor",
    "role": "recruiter",
    "permissions": { "job.create": true, "job.delete": false }
  }
}
```

Sets an httpOnly `refresh_token` cookie.

### POST /auth/refresh/

No body; the cookie is read.

```json
{ "access": "eyJhbGciOi..." }
```

### POST /auth/logout/

```json
{ "detail": "Signed out." }
```

### GET /auth/me/

```json
{
  "id": 2,
  "email": "recruiter@hiringdesk.dev",
  "full_name": "Riya Kapoor",
  "role": "recruiter",
  "permissions": { "candidate.move_stage": true, "audit.read": false }
}
```

## Jobs

### GET /jobs/?status=open&q=backend

```json
{
  "count": 1,
  "next": null,
  "previous": null,
  "results": [
    {
      "id": 1,
      "title": "Senior Backend Engineer",
      "department": "Engineering",
      "location": "Bengaluru",
      "employment_type": "full_time",
      "description": "We are hiring a Senior Backend Engineer.",
      "required_skills": ["python", "django"],
      "openings": 2,
      "status": "open",
      "owner": 2,
      "owner_name": "Riya Kapoor",
      "candidate_count": 7,
      "created_at": "2026-12-10T00:00:00Z",
      "updated_at": "2026-12-10T00:00:00Z"
    }
  ]
}
```

### POST /jobs/

```json
{
  "title": "Data Engineer",
  "department": "Analytics",
  "location": "Remote",
  "employment_type": "full_time",
  "status": "open",
  "openings": 1,
  "required_skills": ["python", "sql"]
}
```

Returns `201` with the created job.

### GET /jobs/1/

Returns one job in the shape above.

### PATCH /jobs/1/

```json
{ "status": "closed" }
```

Returns the updated job.

### DELETE /jobs/1/

`204 No Content`. Admin only.

### GET /jobs/1/pipeline/

```json
{
  "job": { "id": 1, "title": "Senior Backend Engineer" },
  "stages": {
    "applied": [],
    "screening": [{ "id": 7, "full_name": "Priya Desai", "stage": "screening" }],
    "interview": [],
    "offer": [],
    "hired": [],
    "rejected": []
  }
}
```

## Candidates

### GET /candidates/?stage=interview&max_notice_days=30&skill=python

```json
{
  "count": 1,
  "next": null,
  "previous": null,
  "results": [
    {
      "id": 1,
      "full_name": "Aditi Menon",
      "email": "aditi.menon@mailbox.dev",
      "phone": "+919876543210",
      "location": "Bengaluru",
      "job": 1,
      "job_title": "Senior Backend Engineer",
      "stage": "interview",
      "stage_display": "Interview",
      "skills": ["python", "django"],
      "experience_years": "6.5",
      "notice_period_days": 30,
      "expected_salary": 2200000,
      "source": "referral",
      "notes": "",
      "created_at": "2026-12-10T00:00:00Z",
      "updated_at": "2026-12-10T00:00:00Z"
    }
  ]
}
```

### POST /candidates/

```json
{
  "full_name": "Nikhil Rao",
  "email": "nikhil.rao@example.com",
  "job": 1,
  "stage": "applied",
  "skills": ["python"],
  "notice_period_days": 30
}
```

Returns `201` with the candidate.

### GET /candidates/1/

Returns one candidate.

### PATCH /candidates/1/

```json
{ "phone": "+919876543299" }
```

Returns the updated candidate.

### DELETE /candidates/1/

`204 No Content`. Admin only.

### POST /candidates/1/move/

```json
{ "to_stage": "interview" }
```

Returns the candidate with the new stage. Writes a `StageEvent` and an `AuditLog` entry.

### GET /candidates/1/history/

```json
[
  {
    "id": 4,
    "candidate": 1,
    "from_stage": "screening",
    "to_stage": "interview",
    "changed_by": 2,
    "changed_by_name": "Riya Kapoor",
    "via": "manual",
    "created_at": "2026-12-10T00:00:00Z"
  }
]
```

## Dashboard

### GET /dashboard/summary/

```json
{
  "total_candidates": 40,
  "open_jobs": 4,
  "stage_counts": {
    "applied": 14,
    "screening": 11,
    "interview": 9,
    "offer": 3,
    "hired": 2,
    "rejected": 1
  },
  "joinable_buckets": { "immediate": 4, "within_15": 3, "within_30": 5 },
  "joinable_total": 12,
  "stale_count": 6,
  "recent_activity": [
    {
      "id": 91,
      "summary": "Aarav Mehta moved Ananya Iyer from Screening to Interview",
      "actor_name": "Aarav Mehta",
      "entity_type": "candidate",
      "entity_id": 17,
      "via": "manual",
      "created_at": "2026-12-10T09:12:00Z"
    }
  ],
  "recent_imports": [
    {
      "id": 5,
      "filename": "messy_candidates.csv",
      "status": "committed",
      "created_at": "2026-12-10T09:00:00Z"
    }
  ]
}
```

`recent_activity` holds the latest five audit entries with a server-built sentence. `recent_imports` holds the latest three batches visible to the caller, and is empty for viewers. Joinable counts use active candidates (not hired or rejected) with a notice period of 30 days or fewer.

## Pipeline

### GET /pipeline/?job=1

The optional `job` filter limits every stage to one job. Each stage returns up to 50 candidates.

```json
{
  "stages": [
    {
      "key": "applied",
      "label": "Applied",
      "count": 14,
      "candidates": [
        {
          "id": 12,
          "full_name": "Aditi Menon",
          "job_title": "Senior Backend Engineer",
          "skills": ["python", "django", "sql"],
          "notice_period_days": 30,
          "updated_at": "2026-12-10T09:12:00Z"
        }
      ],
      "has_more": false
    }
  ]
}
```

Stages are always returned in pipeline order: applied, screening, interview, offer, hired, rejected.

## Imports

### GET /imports/?status=committed

Paginated batches, newest first. Admins see every batch, recruiters see their own, and viewers receive `403`.

```json
{
  "count": 1,
  "next": null,
  "previous": null,
  "results": [
    {
      "id": 3,
      "filename": "messy_candidates.csv",
      "status": "committed",
      "total_rows": 59,
      "clean_rows": 2,
      "fixed_rows": 48,
      "rejected_rows": 4,
      "duplicate_rows": 5,
      "uploaded_by": 2,
      "uploaded_by_name": "Riya Kapoor",
      "created_at": "2026-12-10T00:00:00Z"
    }
  ]
}
```

### POST /imports/

`multipart/form-data` with `file`.

```json
{
  "id": 3,
  "filename": "messy_candidates.csv",
  "status": "previewed",
  "total_rows": 59,
  "clean_rows": 2,
  "fixed_rows": 48,
  "rejected_rows": 4,
  "duplicate_rows": 5,
  "uploaded_by": 2,
  "uploaded_by_name": "Riya Kapoor",
  "created_at": "2026-12-10T00:00:00Z"
}
```

### GET /imports/3/

Returns the batch summary above.

### GET /imports/3/rows/?outcome=fixed

```json
[
  {
    "id": 10,
    "row_number": 2,
    "raw": { "candidate_name": "  rAHUL sharma ", "E-mail": "rahul.sharma@example.com" },
    "raw_canonical": { "full_name": "  rAHUL sharma ", "email": "rahul.sharma@example.com" },
    "cleaned": {
      "full_name": "Rahul Sharma",
      "email": "rahul.sharma@example.com",
      "phone": "+919876543210",
      "stage": "screening",
      "notice_period_days": 60
    },
    "issues": [
      { "field": "phone", "problem": "Phone '+91-98765-43210' was not standardized.", "fix": "+919876543210" }
    ],
    "outcome": "fixed"
  }
]
```

### PATCH /imports/3/rows/10/

```json
{ "cleaned": { "email": "fixed.person@example.com" } }
```

Returns the updated row.

### POST /imports/3/commit/

```json
{ "imported": 50, "batch": { "id": 3, "status": "committed" } }
```

Runs in one transaction. Creates candidates, `StageEvent` rows with `via=import`, and audit entries.

### POST /imports/3/discard/

```json
{ "id": 3, "status": "discarded" }
```

### GET /imports/3/report.csv

`text/csv` attachment with columns `row,outcome,field,problem,fix`.

## Documents

### GET /documents/

```json
{
  "count": 1,
  "next": null,
  "previous": null,
  "results": [
    {
      "id": 1,
      "title": "Leave and Notice Policy",
      "file": "/media/documents/leave_and_notice_policy.pdf",
      "kind": "policy",
      "uploaded_by": 1,
      "uploaded_by_name": "Aarav Mehta",
      "page_count": 2,
      "status": "ready",
      "error_message": "",
      "chunk_count": 6,
      "created_at": "2026-12-10T00:00:00Z"
    }
  ]
}
```

### POST /documents/

`multipart/form-data` with `file`, optional `title` and `kind`. Admin only.

Returns `201` with the document above, or `422` with `status: "failed"` and an `error_message`.

### GET /documents/1/

Returns one document.

### DELETE /documents/1/

`204 No Content`. Admin only.

### GET /documents/1/chunks/2/

```json
{
  "id": 12,
  "ordinal": 2,
  "page": 1,
  "heading": "Offer policy",
  "text": "An offer is valid for 7 days from the date it is issued...",
  "token_count": 184
}
```

## Assistant

### GET /assistant/conversations/

```json
{
  "count": 1,
  "next": null,
  "previous": null,
  "results": [{ "id": 5, "title": "Who can join within 30 days?", "message_count": 2, "created_at": "2026-12-10T00:00:00Z" }]
}
```

### POST /assistant/conversations/

```json
{ "title": "New conversation" }
```

Returns `201` with the conversation.

### GET /assistant/conversations/5/

```json
{
  "id": 5,
  "title": "Who can join within 30 days?",
  "message_count": 2,
  "created_at": "2026-12-10T00:00:00Z",
  "messages": [
    { "id": 1, "role": "user", "content": "Who can join within 30 days?", "citations": [], "tool_trace": [], "pending_actions": [], "known": true, "missing_info": "", "created_at": "2026-12-10T00:00:00Z" },
    {
      "id": 2,
      "role": "assistant",
      "content": "Two candidates can join within 30 days: Aditi Menon and Ananya Iyer.",
      "citations": [
        { "source_id": "candidate:1", "type": "candidate", "label": "Aditi Menon", "route": "/candidates?candidate=1" }
      ],
      "tool_trace": [{ "name": "search_candidates", "arguments": { "max_notice_days": 30 }, "result": { "count": 2 } }],
      "pending_actions": [],
      "known": true,
      "missing_info": "",
      "created_at": "2026-12-10T00:00:00Z"
    }
  ]
}
```

If the model provider cannot answer, the request returns `503` and the turn is rolled back, so nothing is stored:

```json
{
  "detail": "The assistant could not reach the model. Try again.",
  "code": "llm_unavailable",
  "category": "timeout",
  "retryable": true
}
```

Retryable responses also set `Retry-After: 5`.

### POST /assistant/conversations/5/messages/

```json
{ "content": "Move Ananya Iyer to offer" }
```

```json
{
  "user_message": { "id": 3, "role": "user", "content": "Move Ananya Iyer to offer" },
  "assistant_message": {
    "id": 4,
    "role": "assistant",
    "content": "I have prepared that change. Approve it below and I will apply it.",
    "citations": [],
    "tool_trace": [{ "name": "propose_move_candidate_stage", "arguments": { "candidate_id": 3, "to_stage": "offer" }, "result": { "pending_action_id": 18, "status": "awaiting_user_approval" } }],
    "pending_actions": [
      {
        "id": 18,
        "kind": "move_candidate_stage",
        "target_type": "candidate",
        "target_id": 3,
        "target_label": "Ananya Iyer",
        "payload": { "from_stage": "screening", "to_stage": "offer" },
        "summary": "Move Ananya Iyer from screening to offer",
        "status": "pending",
        "expires_at": "2026-12-10T00:15:00Z",
        "decided_at": null,
        "result": null,
        "before": "screening",
        "after": "offer"
      }
    ],
    "known": true,
    "missing_info": "",
    "created_at": "2026-12-10T00:00:00Z"
  }
}
```

### POST /assistant/actions/18/approve/

```json
{
  "id": 18,
  "status": "approved",
  "summary": "Move Ananya Iyer from screening to offer",
  "result": { "id": 3, "full_name": "Ananya Iyer", "stage": "offer" },
  "decided_at": "2026-12-10T00:02:00Z"
}
```

A second call returns the same stored result without writing again.

### POST /assistant/actions/18/reject/

```json
{ "id": 18, "status": "rejected", "decided_at": "2026-12-10T00:02:00Z" }
```

## Admin

### GET /audit/?entity_type=candidate&action=candidate.stage_change

```json
{
  "count": 1,
  "next": null,
  "previous": null,
  "results": [
    {
      "id": 12,
      "actor": 2,
      "actor_name": "Riya Kapoor",
      "action": "candidate.stage_change",
      "entity_type": "candidate",
      "entity_id": 1,
      "before": { "stage": "screening" },
      "after": { "stage": "interview" },
      "via": "manual",
      "created_at": "2026-12-10T00:00:00Z"
    }
  ]
}
```

### GET /users/

```json
{
  "count": 3,
  "next": null,
  "previous": null,
  "results": [
    { "id": 1, "email": "admin@hiringdesk.dev", "full_name": "Aarav Mehta", "role": "admin" }
  ]
}
```

### POST /users/

```json
{ "email": "new@hiringdesk.dev", "full_name": "New Person", "role": "viewer", "password": "longpassword" }
```

Returns `201` with the user.

### PATCH /users/4/

```json
{ "role": "recruiter" }
```

Returns the updated user.

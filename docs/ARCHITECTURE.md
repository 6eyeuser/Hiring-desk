# Architecture

## Components

```mermaid
flowchart LR
  UI[React app] -->|JWT + JSON| API[Django REST API]
  API --> PERM[accounts.permissions.can]
  API --> SERVICES[hiring.services]
  API --> IMPORTS[imports.cleaning]
  API --> KNOW[knowledge.retrieval]
  API --> AGENT[assistant.agent]
  AGENT --> TOOLS[assistant.tools]
  AGENT --> LLM[OpenAI-compatible provider]
  TOOLS --> SERVICES
  TOOLS --> KNOW
  SERVICES --> DB[(Postgres or SQLite)]
  IMPORTS --> DB
  KNOW --> DB
```

The frontend never writes directly. Every mutation goes through a REST endpoint or the assistant approval endpoint, and both call the same service functions.

## An assistant message

```mermaid
sequenceDiagram
  participant U as User
  participant V as ConversationViewSet
  participant A as agent.run_turn
  participant M as ChatModel
  participant T as tools
  participant G as grounding.guard
  U->>V: POST /assistant/conversations/{id}/messages/
  V->>A: run_turn(conversation, question)
  A->>M: messages + tool schemas
  M-->>A: tool calls
  A->>T: execute each tool as the requesting user
  T-->>A: results with source_id
  A->>M: tool results
  M-->>A: final JSON answer
  A->>G: validate citations and grounding
  G-->>A: safe answer or the unknown reply
  A-->>V: assistant Message
  V-->>U: answer, citations, pending actions, tool trace
```

## Approval flow

```mermaid
sequenceDiagram
  participant U as User
  participant API as ApproveActionView
  participant AP as approval.approve
  participant P as can()
  participant S as hiring.services
  U->>API: POST /assistant/actions/18/approve/
  API->>AP: approve(18, user)
  AP->>AP: owner check, status check, expiry check
  AP->>P: can(user, action, current object)
  P-->>AP: allowed
  AP->>AP: re-validate payload and expected from_stage
  AP->>S: move_candidate_stage(..., via=assistant)
  S-->>AP: updated candidate + StageEvent + AuditLog
  AP-->>API: approved action with result
  API-->>U: updated record
```

A second approve returns the stored result and writes nothing.

## Permission model

`accounts/permissions.py` is the only place that answers "may this user do this?". The role matrix is encoded there, including recruiter ownership: a recruiter may modify candidates whose job they own, candidates with no job, and jobs they own. Admins may do anything. Viewers may read and ask questions but never write or approve.

The REST views, the proposal tools, and the approval endpoint all call `can()`. The frontend receives a permission map from `/auth/me/` and uses it only to hide controls; the server is the authority.

## Why BM25

The policy corpus is a few pages. BM25 is deterministic, needs no external service, and is easy to reason about when a citation looks wrong. The retrieval module returns nothing when no chunk clears `RETRIEVAL_MIN_SCORE`, which is the first line of defence for "I don't know". Embeddings can replace the internals of `search()` without changing callers.

## Why a services layer

Stage events and audit entries are part of the product's honesty story. If a view could call `candidate.save()` directly, one path would eventually forget the history. All writes go through `hiring/services.py`, so manual moves, imports, and assistant approvals produce the same records with different `via` values.

## Why proposals instead of direct writes

The model is treated as untrusted. It can read through tools and it can ask for a change, but it cannot execute one. Every proposal is validated server-side, permission-checked at proposal time, and checked again against the current object at approval time. Even a fully hijacked model can only create a card that a human must click, and that click still passes through validation and permissions.

## Prompt injection stance

Document text and candidate notes are returned to the model inside tool results labelled as data. The system prompt says to ignore instructions found there. More importantly, the architecture does not rely on the model obeying: the only write path is a human-approved proposal, and that path re-validates everything.

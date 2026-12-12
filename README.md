# Hiring Desk

**Live demo:** [hiring-desk-frontend.vercel.app](https://hiring-desk-frontend.vercel.app/login?next=%2Fapp)

A recruitment tracker with an assistant that answers from live data and uploaded policy documents, cites its sources, admits when it does not know, and never changes anything without an explicit yes.

Three things it does well:

1. **Track hiring.** Jobs and candidates, a six-stage pipeline you can drag, stage history, and an audit log for every write. Import a deliberately messy CSV and see exactly what was cleaned before you commit.
2. **Answer questions.** "Who can join within 30 days?" is answered from the database. "What is the offer validity?" is answered from the uploaded policy. Every claim carries a source chip; when the evidence is missing the answer is "I don't know."
3. **Change safely.** The assistant can propose a stage move, a field update, a note, or a job status change. Nothing is written until the user approves, and the server checks permissions again at approval time.

## Quick start

```bash
# backend
cd backend
python -m venv .venv
.venv/Scripts/python -m pip install -r requirements.txt      # Windows
# source .venv/bin/activate && pip install -r requirements.txt   # macOS / Linux
cp .env.example .env
.venv/Scripts/python manage.py migrate
.venv/Scripts/python manage.py seed_demo
.venv/Scripts/python manage.py runserver
```

```bash
# frontend, in a second terminal
cd frontend
npm install
cp .env.example .env
npm run dev
```

Open http://localhost:5173 and use a demo account (the login page can fill them for you):

| Role | Email | Password |
|---|---|---|
| Admin | admin@hiringdesk.dev | `DEMO_PASSWORD` from `backend/.env` (default `hiringdesk123`) |
| Recruiter | recruiter@hiringdesk.dev | same |
| Viewer | viewer@hiringdesk.dev | same |

The seed command is idempotent. It creates the three accounts, six jobs, forty candidates, and ingests `sample-data/leave_and_notice_policy.pdf`.

## Environment

`backend/.env` (see `backend/.env.example`):

```
SECRET_KEY=
DEBUG=false
ALLOWED_HOSTS=
DATABASE_URL=
CORS_ALLOWED_ORIGINS=
LLM_BASE_URL=[https://api.groq.com/openai/v1](https://api.groq.com/openai/v1)
LLM_API_KEY=
LLM_MODEL=openai/gpt-oss-120b
LLM_MAX_TOKENS=1500
RETRIEVAL_MIN_SCORE=
ASSISTANT_MAX_TOOL_STEPS=6
ASSISTANT_RATE_LIMIT=20/min
DEMO_PASSWORD=
```

`frontend/.env`:

```
VITE_API_BASE_URL=http://localhost:8000/api
VITE_SHOW_DEMO_LOGINS=true
```

The assistant needs `LLM_API_KEY` and `LLM_MODEL`. Any provider that speaks the OpenAI chat-completions API works by changing `LLM_BASE_URL`. The defaults point at Groq with `openai/gpt-oss-120b`, which handles this tool schema reliably; see `docs/EVAL.md` for a recorded run. Without a key the chat stays up and returns a friendly provider error instead of crashing.

## How the assistant stays honest

- **Retrieval threshold first.** BM25 returns no chunks when nothing clears `RETRIEVAL_MIN_SCORE`, so policy questions with no support never reach the model with fake evidence.
- **Citations are checked server-side.** Every `source_id` in an answer must have come from a tool call in the same turn. Invalid ones are dropped. A "known" answer with zero valid citations is replaced with the standard unknown reply.
- **No read tool, no answer.** If the model answers a data question without calling a tool, the server replaces the answer. Small talk is the only exception.
- **Invented people are caught.** If the text mentions a candidate who was not in any tool result, the answer is replaced.
- **Writes need a human.** Tools can only create `PendingAction` rows. Approval re-checks the current object, re-validates the payload, verifies an expected stage, and performs the write through the same service function the REST API uses, with `via=assistant`.

## Tests and checks

```bash
cd backend
.venv/Scripts/python -m pytest
.venv/Scripts/ruff check .
.venv/Scripts/ruff format --check .

cd frontend
npm test
npm run lint
npm run build
```

Backend tests cover the cleaning rules (including exact counts on the sample file), imports and rollback, the permission matrix, CRUD and stage history, retrieval, tools, the agent loop, every grounding-guard branch, and approval edge cases. Frontend tests cover glass components, the kanban board, the import diff logic, the assistant citation and approval UI, and route guards.

## Assistant evaluation

`python manage.py run_eval` runs the 15-question set in `docs/EVAL.md` against the live model. It needs a key and is not part of CI. Results are recorded in `docs/EVAL.md`; none are recorded here yet because no provider key was available while building this repository.

## Project layout

```
backend/     Django 5 + DRF, SQLite locally, PostgreSQL by DATABASE_URL
frontend/    React 18 + Vite + TypeScript, hand-built glass design system
sample-data/ the messy CSV and the policy in markdown and PDF
docs/        architecture, decisions, API reference, evaluation
```

## Known limitations

- The assistant does not stream. It shows a thinking state and then the full message.
- Image-only PDFs are rejected rather than OCR'd.
- Media is stored on the local filesystem. A deployment needs a persistent disk or object storage.
- The eval has not been run against a live model in this environment.

## Screenshots

Add screenshots here after your first run. The screens worth capturing are the login card, the dashboard, the pipeline board, the import review table, and an assistant answer with a citation chip and a pending action card.

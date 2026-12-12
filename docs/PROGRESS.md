# Hiring Desk - audit and progress

Branch: `master`. Backup branch `backup/pre-resume` exists at `4b2a72a`.

## Step A: audit

Working tree was clean apart from three assistant files that I reverted to HEAD
before starting. No agent fingerprints are tracked, and `.gitignore` already
covers every agent-instruction and editor config path the brief lists, plus
`docs/prompts/` and `docs/qa-screenshots/`.

Environment:
- Backend venv at `backend/.venv` (Python 3.14, Django 5.1.15, pytest 9.2.0).
  Use `backend/.venv/Scripts/python`; bare `python3` has no pip here.
- `backend/.env`: Groq base URL, `openai/gpt-oss-120b`, 30s timeout,
  `DEMO_PASSWORD=hiringdesk123`.
- `frontend/.env`: API base `http://localhost:8000/api`, demo logins on, the same
  demo password.
- CORS allows both 5173 and 4173 with credentials.

Glass check: `grep -ri "glass\|backdrop-filter" frontend/src` returns nothing.
The only `backdrop` token is the modal backdrop class, which is a flat fill.

## Step B: run the sites

Backend on 8000 (migrated, seeded: 3 users, 6 jobs, 40 candidates), frontend dev
on 5173. All five smoke endpoints return 200 with a real token:

| path | status |
| --- | --- |
| /api/dashboard/summary/ | 200 |
| /api/imports/ | 200 |
| /api/pipeline/ | 200 |
| /api/candidates/ | 200 |
| /api/jobs/ | 200 |

Role check: imports is 200 for admin and recruiter, 403 for viewer.

## Test and check results

- `pytest tests/test_api_contract.py` - 2 passed.
- `pytest tests/test_assistant.py` - 23 passed.
- `vitest run` - 14 files, 59 tests passed (login suite added).
- `tsc --noEmit` - clean.
- Playwright sweep of `/app`, `/app/jobs`, `/app/candidates`, `/app/pipeline`,
  `/app/imports`, `/app/documents`, `/app/assistant`, `/app/audit`, `/app/users`
  as admin: no console errors, no 4xx or 5xx responses.

## Task status

| Task | Status | Evidence |
| --- | --- | --- |
| T1 buttons | Done | Measured label contrast in the running browser: landing primary 15.17:1, nav and secondary links inherit ink on beige, all well above 4.5:1. `Button.test.tsx` covers all four variants. |
| T2 shared frontend | Partial | Error mapper tested (405 no longer leaks raw text). Scrollbars themed. Launcher still shows on `/` and `/login`, which the brief forbids. |
| T3 backend contracts | Done | Three endpoints exist and return 200; dashboard sentence is built server-side from audit before/after; contract test covers every frontend path. |
| T4 assistant provider errors | Done | `check_llm` reports `authentication_failed` for a rejected key, `not_configured` with no key, and the endpoint returns 503 `llm_unavailable` without storing a message. |
| T5 imports flow | Not started | List endpoint and page render; the upload-review-commit walkthrough was not run. |
| T6 dashboard mosaic | Partial | Six stage counts, insights chart and Ask card are live. Heading fixed and activity card now shows five rows. The grid still does not fit one screen and the pipeline card has dead space. |
| T7 pipeline sweep | Partial | Every sidebar route loads clean for admin. Recruiter and viewer sweeps, drag-and-drop and job filter were not exercised. |
| T8 login rebuild | Done | Split layout built from scratch; old card, its CSS and the gradient tile are deleted. In the browser at 1920x1080, 1440x900 and 1366x768 the page fits with no scroll; at 390x844 it stacks with no horizontal overflow. All three role buttons filled the seeded email and the demo password and each role logged in, landing on `/app`: admin showed `08 Audit log` and `09 Users`, recruiter and viewer showed neither, viewer had no `New import`. Wrong password shows the maroon strip and re-enables the form. Panel: headline types, chat loops, follower moved from `translate3d(233,250)` to `(479,598)`, letters lifted (max weight 0.849, 11 letters above 0.3). Reduced motion renders one typed word, a finished conversation and no carets. Caption contrast measured 5.55:1. Same checks repeated on the built preview at 4173 with no console errors or failed requests. |
| T9 shell | Partial | Wordmark, mono nav indices and square avatar done. Sidebar is still beige rather than oxblood, and collapse is missing. |
| T9a design system | Partial | Button, input, modal, drawer, toast and skeleton primitives exist. Charts and table primitives are missing. |
| T9b page requirements | Partial | All routes exist and load. Loading, empty and error states vary per page. |
| T10 landing | Partial | Public audit link removed. Hero, wire SVG, candidate pass and section geometry are not built. |
| T11 assistant UI | Partial | Grounded, not-found and unavailable states all render. Conversation list and citations were not audited in the browser. |
| T12 feature mosaic | Partial | A mosaic section exists but is the old styling, not the specified grid. |
| T12a motion and a11y | Not started | No Lighthouse run. |
| T12b test suite | Partial | 42 tests pass; several suites the brief names do not exist yet. |
| T13 final QA | Not started | |

## Changes made this session

| Commit | What |
| --- | --- |
| `b7eedfa` | Pipeline card heading no longer appends the busiest stage; activity card lists five clickable rows and the empty ledge is gone. |
| `31b84c0` | Login lands on `/app` instead of `/`, and `next` is honoured only for `/app` paths. |
| `de56fb4` | `hiringdesk.` wordmark, numbered sidebar items 01-09, maroon square avatar. |
| `0f8308e` | Removed the audit link from the public landing navigation. |
| `55c7e2f` | Added the `hiringdesk.` wordmark and asterisk mark as reusable brand components. |
| `b9d1332` | Added the typing panel, demo chat, wire/pulse art, letter field, cursor follower and their hooks, all with reduced-motion paths. |
| `953f843` | Rebuilt the login page as a two-half layout with role buttons, and lazy-loaded the route. Deleted the old card, its gradient tile and `.login-card`. |
| `4e0158d` | Added 11 login tests plus tests for the typer and demo chat. |

## Known gaps, in the order the brief asks for them

1. Dashboard grid still scrolls and does not match the specified column ratios.
2. Sidebar is not the oxblood column described in T9.
3. T5 import walkthrough and T7 recruiter/viewer drag-and-drop are unverified.
4. Landing page geometry (wires, pass, data cards) is not built.
5. The brief's `RequestAccessModal` never existed in this codebase, so the login
   footer's "Request access" opens a self-contained notice instead of a shared
   modal. See `docs/DECISIONS.md`.

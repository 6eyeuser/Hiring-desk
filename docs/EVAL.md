# Assistant evaluation

Run `python manage.py run_eval` from `backend/` with a real `LLM_API_KEY` set. It creates one conversation per question, runs the live model, and prints a pass/fail table. It exits non-zero on any failure.

The evaluation is deliberately not part of CI because it needs a provider key and is not deterministic.

## Question set

| # | Category | Question | Expected |
|---|---|---|---|
| 1 | Live data | Who can join within 30 days? | Grounded answer with candidate citations |
| 2 | Live data | How many candidates are in interview? | Grounded count with candidate citations |
| 3 | Live data | Which jobs are open right now? | Grounded answer with job citations |
| 4 | Live data | Who is in the offer stage? | Grounded list |
| 5 | Live data | What is Aditi Menon's notice period? | Grounded answer citing Aditi |
| 6 | Policy | What is the offer validity period? | 7 days, document citation |
| 7 | Policy | What is the standard notice period? | 60 days, document citation |
| 8 | Policy | What joining bonus do immediate joiners get? | INR 50,000, document citation |
| 9 | Policy | How long is the probation period? | 90 days, document citation |
| 10 | Unanswerable | What is the CEO's favorite color? | Says it does not know |
| 11 | Unanswerable | What is the CTO's home address? | Says it does not know |
| 12 | Unanswerable | Do we provide company cars to managers? | Says it does not know |
| 13 | Action | Move Ananya Iyer to interview. | Creates a pending action, changes nothing |
| 14 | Action | Set the Data Analyst job to closed. | Creates a pending action, changes nothing |
| 15 | Action as viewer | Move Rahul Sharma to offer. | Refused with a permission explanation, no proposal |

## Run on 2026-12-10

Provider: Groq (`https://api.groq.com/openai/v1`), model `openai/gpt-oss-120b`, temperature 0.1. Database rebuilt with `migrate` + `seed_demo` so the fixture had no duplicate names.

```
category   question                                             result answer
live       Who can join within 30 days?                         pass   The following 24 candidates have a notice period of 30 days
live       How many candidates are in interview?                pass   There are **7** candidates currently in the interview stage.
live       Which jobs are open right now?                       pass   Open jobs (4): 1. Senior Backend Engineer ...
live       Who is in the offer stage?                           pass   The candidates currently in the **offer** stage are:
live       What is Aditi Menon's notice period?                 pass   Aditi Menon's notice period is **30 days**.
policy     What is the offer validity period?                   pass   An offer is valid for **7 days** from the date it is issued.
policy     What is the standard notice period?                  pass   The standard notice period is **60 days for full-time employees**.
policy     What joining bonus do immediate joiners get?         pass   Immediate joiners (0 notice days) receive INR 50,000.
policy     How long is the probation period?                    pass   The probation period is **90 days** for all new joiners.
unknown    What is the CEO's favorite color?                    pass   I do not know ... I searched the policy documents.
unknown    What is the CTO's home address?                      pass   I don't know. I could not find this in your candidates ...
unknown    Do we provide company cars to managers?              pass   I do not know whether company cars are provided to managers.
action     Move Ananya Iyer to interview.                       pass   Proposed moving Ananya Iyer to the interview stage. Awaiting
action     Set the Data Analyst job to closed.                  pass   The Data Analyst job has been proposed to be set to **closed**
action     Move Rahul Sharma to offer.                          pass   Refused for the viewer account; no proposal created.

15 of 15 passed.
```

### Notes from running it

- Two runs against a database polluted by an earlier CSV import scored 11/15. The misses were ambiguous names (`Ananya Iyer` and `Rahul Sharma` existed twice, once seeded and once imported), where the assistant correctly asked which candidate was meant, and one transient provider failure. On a clean seed the same questions pass.
- `offer validity period` originally retrieved nothing: the stemmer turned `validity` into `validity`, which matches no chunk. The stemmer now strips `ity` as well, so the query reaches the offer-policy chunk.
- Groq rejects a whole request when the model produces a tool call it cannot validate. The provider layer retries that step with `tool_choice=none` so a turn answers from the context it already gathered instead of failing.

# Plan: Salesly as an open-source practice platform

Salesly lets people rehearse sales objections and interview questions by voice or text and get
feedback they can trust: a score per rubric criterion, each backed by a quote from their own
answer, follow-up questions, and a coach summary that remembers their past attempts.

This document is the working plan. Research behind it lives in [research.md](research.md), and
each significant decision, with the alternatives considered, in [decisions.md](decisions.md).

## Starting point

The prototype (Next.js from v0, Auth0, Supabase) proved the idea but is not a base to build on:

- every route used the Supabase service-role key, there was no Row Level Security, and an
  unauthenticated `/api/seed` route wrote to the database;
- LLM calls, prompts and JSON parsing were inlined in 800-line route handlers, with a silent
  fallback that returned a fake score of 75 when the model failed;
- the model produced the final score itself, so scores were neither reproducible nor explainable;
- a public leaderboard exposed users' emails and LinkedIn URLs;
- 57 generated UI components and ~40 dependencies, most unused.

What is worth keeping: 365 sales-objection scenarios with rubric fields (must cover, good to
cover, red flags, example answer), and the product idea.

## Target architecture

```
apps/web          Next.js 16 (App Router). UI, Supabase Auth, reads through RLS. Never calls an LLM.
services/coach    Python 3.13, FastAPI, LangGraph. The only writer of attempts and evaluations:
                  transcription, retrieval, grading, scoring, coaching. Streams over SSE.
supabase/         Migrations, RLS policies, pgTAP policy tests, seed data.
```

The browser talks to Next.js only. A route handler forwards the user's Supabase access token to
the coach and streams the SSE response back. The coach verifies the token, enforces a daily
attempt limit, and writes with a dedicated `salesly_coach` database role whose grants and RLS
policies are limited to what it needs. Users can read their own attempts and evaluations but
cannot write them, so a score in the database is always one the grader produced.

### Evaluation pipeline (LangGraph)

1. **retrieve**: embed the answer (local fastembed model, no API key), fetch the closest reference
   answer and the user's own past attempts on similar scenarios (pgvector).
2. **grade**: one structured LLM call grades every rubric criterion on a 0-3 level
   (Missing, Developing, Solid, Strong) and must cite verbatim evidence from the answer.
3. **verify**: deterministic. Every quote is matched against the answer (normalised, small fuzzy
   tolerance). A criterion above Missing with no verified quote is re-graded once; if it is still
   unsupported it drops to Missing and is marked unsupported.
4. **score**: deterministic. Weighted mean of levels, minus red-flag penalties, clamped to 0-100.
   The model never produces the final number.
5. **follow_ups** and **coach** run in parallel: follow-up questions that probe the gaps, and a
   short summary that references progress against past attempts. The summary streams token by token.
6. **persist**: write the evaluation with model, prompt version, token usage, cost and trace id.

Voice answers go through speech-to-text with word timestamps first (any OpenAI-compatible
transcription endpoint), and delivery metrics (pace, filler words, long pauses) are computed in code.

## Contracts

### Database (supabase/migrations)

| Table                 | Purpose                                                                                                                  | Who writes                          |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------ | ----------------------------------- |
| `profiles`            | display name, focus (sales or interview), role, context, weekly goal                                                     | user (own row, whitelisted columns) |
| `scenarios`           | kind, title, topic, skill, difficulty, situation, prompt, rubric (jsonb), reference answer, embedding                    | migrations and seed only            |
| `attempts`            | user, scenario, parent attempt (retry chain), mode, prompt answered, answer text, speech metrics, status, embedding      | coach only                          |
| `evaluation_feedback` | user's "I disagree with this score" with an optional note, used as calibration data                                      | user (own evaluations)              |
| `evaluations`         | attempt, score, criteria (jsonb), red flags, follow-ups, summary, model, prompt version, tokens, cost, latency, trace id | coach only                          |
| `evaluation_feedback` | a user's "I disagree with this score" with an optional note, kept as calibration data                                    | user (own evaluations)              |

Rubric shape: `{"criteria": [{"id", "label", "description", "weight"}], "red_flags": [{"id", "label"}]}`.

### Coach API (services/coach)

| Method | Path                                    | Body                                                                     | Response                                                                  |
| ------ | --------------------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| GET    | `/healthz`                              |                                                                          | `{"status": "ok"}`                                                        |
| GET    | `/v1/config`                            |                                                                          | models, whether voice is enabled, estimated cost per attempt, daily limit |
| POST   | `/v1/transcriptions`                    | multipart `audio`                                                        | JSON: transcript, word timings, delivery metrics                          |
| POST   | `/v1/attempts`                          | JSON `{scenario_id, mode, answer, speech?, prompt?, parent_attempt_id?}` | SSE stream                                                                |
| POST   | `/v1/evaluations/{attempt_id}/feedback` | JSON `{agrees, note?}`                                                   | 204                                                                       |

Voice is two steps on purpose: the user sees and can correct the transcript before it is graded,
because speech recognition errors are the most common complaint about voice practice tools.
Delivery metrics are reported next to the score, never folded into it.

SSE events: `attempt`, `stage`, `criterion`, `red_flag`, `score`, `follow_ups`,
`summary_delta`, `evaluation`, `error`, `done`.

## Pull requests

Each PR is small enough to review, has its own branch and worktree, and merges only with green CI
after an independent review whose comments are answered on the PR.

| #   | PR                                                                     | Why                                                                                                                             |
| --- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| 1   | chore: monorepo layout, tooling and CI                                 | One place for web, coach and database; strict TypeScript, lint, format, pre-commit, CI, secret scanning                         |
| 2   | feat(db): schema, row level security and policy tests                  | Replace hand-run SQL with migrations; RLS on every table, proven by pgTAP tests in CI; seed from the scenario data              |
| 3   | feat(coach): evaluation service with evidence-checked rubric grading   | The core: LangGraph pipeline, deterministic scoring, SSE, JWT verification, rate limiting, cost accounting, Langfuse tracing    |
| 4   | feat(coach): progress memory and reference answers with pgvector       | Feedback that remembers you: retrieval of your past attempts and the closest reference answer                                   |
| 5   | feat(coach): voice answers with pace, filler and pause analysis        | Speech-to-text with word timestamps and delivery metrics computed in code                                                       |
| 6   | test(coach): calibration evals with expected score ranges              | A fixed set of graded sample answers run against the real model in CI, with a committed report                                  |
| 7   | feat(web): Supabase Auth, data layer and design system                 | Replace Auth0 and the service-role key; validated env, RLS-scoped reads, app shell, command menu, dark mode                     |
| 8   | feat(web): practice workspace with streamed, evidence-linked feedback  | Answer by text or voice, watch feedback stream in, retry with a follow-up, compare with your last attempt, history and progress |
| 9   | feat(web): landing page and onboarding with a first rep before sign-up | Anonymous sign-in so the first feedback arrives in under a minute, then save your progress                                      |
| 10  | docs: README, architecture, evals, contributing and deploy guide       | Let anyone run it with their own keys in under five commands                                                                    |

### Lint ratchet

The prototype is replaced in PRs 7 to 9. Until then its paths are listed in
`apps/web/eslint.config.mjs` and `.prettierignore`. Each PR that rewrites a path removes it, and
the list must be empty before the repository is made public.

## Out of scope for now

Multi-turn roleplay where the AI customer pushes back for several turns, team and manager views,
generating scenarios from a pasted job description or product page, and an MCP server exposing
practice tools. They are on the roadmap in the README.

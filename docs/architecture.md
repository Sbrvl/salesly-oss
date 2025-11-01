# Architecture

Salesly is practice for the moments of a tech sales phone call
([D21](decisions.md#d21-tech-sales-phone-calls-only)). It is three parts: a Next.js web app, a Python coach service and a Supabase project (Postgres
and Auth). This page explains how they fit, where the trust boundaries are and why. The decisions
behind it, with the alternatives considered, are in [decisions.md](decisions.md).

## Components

| Part     | Code             | Responsibility                                                                                                                                                            |
| -------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Web      | `apps/web`       | Next.js 16 App Router. Pages, Supabase Auth (email links and guest sessions), reads under row level security, the SSE proxy to the coach. Never calls a model.            |
| Coach    | `services/coach` | Python 3.13, FastAPI, LangGraph. Transcription, retrieval, grading, quote verification, scoring, follow-ups and the summary. The only writer of attempts and evaluations. |
| Database | `supabase/`      | Migrations, RLS policies, pgTAP tests, the scenario seed. pgvector for retrieval.                                                                                         |
| Models   | configuration    | Any OpenAI-compatible endpoint: OpenRouter by default, Ollama locally. Speech-to-text through any OpenAI-compatible transcription endpoint (Groq by default).             |

## Data flow of one answer

1. The browser posts `{scenario_id, answer, prompt?, parent_attempt_id?, round_id?}` to the web app's
   `/api/attempts` route handler. The handler checks the origin, reads the user's session and
   validates the body.
2. It forwards the body to the coach's `POST /v1/attempts` with the user's Supabase access token,
   and pipes the response stream straight back. Closing the tab ends that stream only: the
   evaluation runs on in the coach (see Streaming).
3. The coach verifies the token, checks that the user's profile is complete (409 otherwise) and
   holds no text addressed to the grader, that the scenario exists and is not archived, that a
   retry's parent belongs to the same user and scenario, that a round answer is for one of the
   round's scenarios not yet answered in it, and that the user is under the daily limit. All of
   this happens before any model call; failures are plain HTTP errors (401, 403, 404, 409, 422,
   429). It renders the buyer's line for the user's product with `render_scenario_text` and
   stores that exact line on the attempt.
4. It inserts the attempt as `pending` and runs the evaluation graph as a server-side task,
   relaying its SSE events as it goes: `attempt`, `stage`, `criterion` (graded, then verified), `red_flag`, `score`,
   `follow_ups`, `summary_delta`, `evaluation`, `error`, `done`.
5. The browser folds the events into feedback state with a reducer, so criteria fill in as they are
   verified and the summary types itself out. A stored evaluation is read back later through RLS for
   history and progress.

Voice is two requests on purpose: `POST /v1/transcriptions` returns a transcript with word
timings and delivery metrics computed in code (pace, fillers, pauses), the user corrects the
transcript, and only then is it submitted as an attempt. Recognition errors are never graded, and
audio is never stored.

## The evaluation graph

```mermaid
flowchart LR
  R[retrieve] --> G[grade] --> V{verify}
  V -->|unsupported criteria, first pass| RG[regrade] --> V
  V -->|all checked| S[score]
  S --> F[follow_ups]
  S --> C[coach]
  F --> P[persist]
  C --> P
```

- **retrieve** fetches, with pgvector over scenario embeddings, the user's three most recent
  evaluated attempts on this or a similar scenario. Retrieval is optional: if it fails, grading goes on without it.
- **grade** is one structured-output call returning a level and verbatim quotes per criterion, plus
  red flags with quotes.
- **verify** matches every quote against the answer on normalised word tokens with a 0.9
  similarity threshold and returns character offsets for highlighting. Criteria above Missing
  without a verified quote go to **regrade** once; after that they drop to Missing and are marked
  unsupported.
- **score** is the formula in the [README](../README.md#how-evaluation-works). No model output
  reaches the number except through verified levels.
- **follow_ups** and **coach** run in parallel. The coach summary streams token by token.
- **persist** stores the evaluation with model, prompt version, rubric version, tokens, cost,
  latency and trace id.

LangGraph earns its place here because of the conditional re-grade loop, the parallel branch and
streaming of intermediate state ([D3](decisions.md#d3-langgraph-for-the-evaluation-pipeline)).
Tests drive the same graph with scripted models.

## Trust model

- **Identity.** Supabase Auth issues the tokens. The web app checks the session in every page and
  handler (`getClaims()`), not only in the proxy. The coach verifies tokens against the project's
  JWKS with pinned algorithms, audience and issuer, and rejects the anonymous API key.
- **Reads.** The browser holds only the publishable key. Every table has RLS; users read their own
  profile, attempts and evaluations, and update only whitelisted profile columns.
- **Writes of scores.** Users cannot insert or update attempts or evaluations. The coach connects
  as `salesly_coach`, a role without RLS bypass and with column-level grants. Its policies on user
  data match only the user named by `app.user_id`, which the coach sets per transaction from the
  verified token; a query that forgets the user filter sees nothing. So a score in the database is
  always one the pipeline computed ([D17](decisions.md#d17-database-the-coach-is-the-only-writer-of-scores)).
- **Hidden data.** Reference answers and grading telemetry are not readable by users;
  `get_reference_answer()` reveals a reference answer, rendered with the caller's own product,
  only after the user has an evaluated attempt on that scenario.
- **Prompt injection.** Answers, questions and profile text (role, product name and summary) go into
  prompts inside delimiters with a random nonce and an instruction to treat them as data. System
  prompts hold the scenario template with its placeholders, never the user's values, and a profile
  whose text addresses the grader is refused before any model call. Product names and summaries
  are length-limited and cannot hold braces or control characters. Quotes are checked in code and the score is
  computed in code, so an answer that talks the model into a high level still needs words that
  support it.
- **Abuse.** A per-user limit of attempts in any rolling 24 hours, counted in Postgres and checked
  before any model call, applies to guests too. Answers are capped at 6,000 characters.
- **Proof.** pgTAP tests cover every policy, pin every grant, policy and executable function in a
  snapshot, and fail if any table lacks RLS.

## Choosing scenarios

Which scenarios a random round draws is decided in Postgres by `pick_round_scenarios(seed, size)`,
run as the user so row level security limits it to their own history. The web app's
`lib/recommend.ts` applies the same ranking for single "next" picks; change both together.

1. **Pool.** Active scenarios in the profile's product area. If the area has fewer than `size`,
   every active scenario (the round then shows other areas, and the UI says so). An incomplete
   profile is refused.
2. **Level.** Starts at 1. Walking the user's evaluated attempts oldest first, each score on a
   scenario at the current level counts up (70 or more) or down (under 40); the second up moves the
   level up one (at most 3), the second down moves it down one (at least 1), and both counts reset
   on a move.
3. **Weakest skill.** The skill with the lowest average score over evaluated attempts on active
   scenarios, ties broken by name; none for a new user.
4. **Rank.** Ascending by: attempted in the last 7 days (any status) last; distance between the
   scenario's difficulty and the level; `floor(h / weight)`; scenario id. `h` is the first 8
   hex digits of `md5('<seed>:<scenario id>')` read as an integer, and `weight` is 3 when the
   stage is one of the role's (SDR/BDR: opener, gatekeeper, discovery, objection; Account
   executive: discovery, objection, pricing, closing; Sales engineer: technical, procurement,
   discovery, objection; any other role, founders included: none) and 1 otherwise, doubled when
   the scenario trains the weakest skill. Integer division keeps SQL and JavaScript identical.
5. **Round.** The first `size` by rank, then ordered by call stage (opener to closing) so the
   round plays like one call. Seeds are below 2^53 so JavaScript reads them exactly. The same
   seed, history and day give the same round: the 7-day window in step 4 depends on `now()`, so
   the same seed can draw a different round later. The insert recomputes the pick at insert
   time.

Users may insert only a round's `size` (`start_round(size)` does exactly that). A BEFORE
INSERT trigger draws the seed with `random()` and fills `scenario_ids` from the pick, so a
client can neither choose its scenarios nor pick a seed. Calling `pick_round_scenarios` with any
seed stays possible and is harmless: no user can insert a seed.

Re-rolling is bounded. A user has at most one open round (a partial unique index on `user_id`
where neither `completed_at` nor `abandoned_at` is set). Starting a round first settles the open
one (`settle_round`, so a round left with only archived moments is completed, not abandoned) and
marks it `abandoned_at` otherwise; the coach refuses answers to an abandoned round (409) and
history shows it as abandoned. At most 20 rounds start per user per rolling 24 hours (the
`round_starts_per_day` constant in `practice_rounds_draw`; error 53400 `daily round limit
reached`). Re-rolling until an easy round appears is therefore possible but slow and visible.

Answering a round:

- A round moment answers the scenario's own buyer line: `round_id` with `parent_attempt_id` is
  refused (422).
- One live attempt per moment: a partial unique index on `(round_id, scenario_id)` where status
  is not `failed` holds the moment while an answer is pending or evaluated. The coach checks
  first (409) and maps a unique violation from a concurrent request to the same 409, before any
  model call. A failed attempt frees the moment.
- **Stale pending.** A pending attempt older than `PENDING_TIMEOUT_SECONDS` (default 900, which
  config validates to exceed an evaluation's worst case: 4 sequential model calls x 3 tries x
  `LLM_TIMEOUT_SECONDS`) counts as failed: the coach marks it failed in the same transaction that
  inserts the new answer, and ignores it when loading the round. A crashed coach therefore holds
  a moment for at most that long.
- The coach locks the round row (`FOR NO KEY UPDATE`: it only blocks other writers of the row,
  not inserts of attempts whose foreign key points at it) at the start of the evaluation's transaction, then
  marks the attempt evaluated and completes the round when every moment has an evaluated
  attempt. Two evaluations finishing a round together run one after the other, so the second
  sees the first and the round cannot stay open for good.
- **Retired moments.** A moment whose scenario is archived after the round started is skipped:
  the coach still refuses new attempts on it (422 "scenario is archived"), but completion only
  counts moments whose scenario is active (`public.settle_round`). Completion is re-checked on
  every evaluation and whenever the user starts a round, and the scenario migration that archives
  completes rounds left with only archived moments, so a round never gets stuck.

## Streaming

FastAPI streams SSE natively; each graph update is turned into one event. The Next.js route handler
returns the coach's body unchanged with `Cache-Control: no-transform` and `X-Accel-Buffering: no`
so proxies do not buffer it. The browser reads it with `fetch` and a small SSE parser rather than
`EventSource`, because the request is a POST with a body. One request is in flight at a time.

Grading does not depend on the stream. The coach runs each evaluation as a task it owns
(`GradingJobs`) and stores every event it emits; the POST stream follows that task. A client that
disconnects (a reload, a dropped network) ends only its own stream, so a paid model call is never
thrown away. `GET /v1/attempts/{id}/events` (the owner's token; 404 for anyone else) replays the
stored events and then follows the live ones; finished evaluations stay replayable for ten
minutes. Without a live job on this instance (after a restart, or on another instance) it sends a
single `done` event with the stored status, and the result is read from the database. Model calls
stay bounded by `LLM_MAX_CONCURRENCY`. An evaluation is stopped and its attempt failed at its
worst-case deadline or on a graceful shutdown; after a crash the stale-pending timeout fails it.

## Design decisions and trade-offs

| Decision                                          | Trade-off accepted                                       | Record                                                                         |
| ------------------------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Supabase Auth with a guest first rep              | Anonymous accounts need periodic cleanup                 | [D1](decisions.md#d1-supabase-auth-replaces-auth0-with-an-anonymous-first-rep) |
| A separate Python coach                           | Two runtimes to build, test and deploy                   | [D2](decisions.md#d2-nextjs-web-app-plus-a-python-coach-service)               |
| Levels and quotes from the model, score from code | Scores still depend on the grader model, which is stored | [D4](decisions.md#d4-evidence-checked-deterministic-scoring)                   |
| Local embeddings                                  | A 130 MB model baked into the coach image                | [D5](decisions.md#d5-embeddings-have-a-job)                                    |
| Two-step voice                                    | One more click before feedback                           | [D6](decisions.md#d6-voice-record-transcribe-correct-then-evaluate)            |
| Fake models in CI, real model in nightly evals    | PR checks cannot catch model drift                       | [D8](decisions.md#d8-evals-fake-model-on-every-pr-live-model-on-main)          |
| Model choice is configuration                     | Calibration holds only for the evaluated model           | [D13](decisions.md#d13-model-choice-is-configuration)                          |
| Vercel, Fly.io and Supabase cloud                 | Three providers to configure                             | [D16](decisions.md#d16-deployment)                                             |

## Testing strategy

Each layer is tested where it is cheapest to be exact: pure functions and the graph with scripted
models in pytest, the browser's stream reducer and parsers in Vitest, every database rule in pgTAP,
and the assembled product in Playwright against a real local stack with a deterministic mock model
(`apps/web/e2e/mock-llm`). The real model is only exercised by the calibration evals, which have
expected score ranges per sample answer ([evals.md](evals.md)).

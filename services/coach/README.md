# Salesly coach

FastAPI service that grades practice answers against a rubric and streams the feedback over
Server-Sent Events. It is the only writer of `attempts` and `evaluations`.

The model grades each criterion on a 0-3 level and must quote the answer; the service checks
every quote against the answer, re-grades unsupported criteria once, and computes the score
itself. See [docs/plan.md](../../docs/plan.md) for the architecture and API contract.

Before grading, the coach retrieves the user's three most recent evaluated attempts on this
scenario or on a similar one (scenario embeddings at cosine similarity 0.8 or more, compared with
pgvector), with their level on each criterion, so the coach summary can say what improved or
still repeats. Scores are never shown to the coach. The grader sees only the current scenario's
own reference answer, as calibration, and is told never to reproduce it in a rationale.

Scenario embeddings cover the title, situation and prompt (never the reference answer) and are
computed locally by the backfill below (fastembed, `BAAI/bge-small-en-v1.5`, 384 dimensions, no
API key). The service itself never loads the model. Retrieval is optional: if the query fails or
takes more than 2 seconds, the attempt is graded without memory.

Every user-scoped query sets `app.user_id` for its transaction first; the database policies for
the `salesly_coach` role match only that user's rows.

## Run

```sh
cp .env.example .env   # fill in DATABASE_URL, SUPABASE_URL and LLM_API_KEY
uv sync
uv run uvicorn --factory coach.main:app_from_env --reload
```

Embed the scenarios once after seeding (idempotent, only scenarios without an embedding; pass
`--refresh` after changing the model or the embedded text):

```sh
uv run python -m coach.embed_scenarios
```

Or with Docker (the image includes the embedding model): `docker build -t salesly-coach . && docker run --env-file .env -p 8000:8000 salesly-coach`.

## Test

```sh
uv run pytest
uv run ruff check && uv run ruff format --check && uv run mypy
```

Tests use an in-memory repository and scripted models, so they need no database or API key.

## Environment

Every variable is documented in [.env.example](.env.example). The service refuses to start when
a required one is missing or invalid, and names the variable in the error.

## API

| Method | Path           | Notes                                                                 |
| ------ | -------------- | --------------------------------------------------------------------- |
| GET    | `/healthz`     | Liveness.                                                             |
| GET    | `/v1/config`   | Models, daily limit, answer limit, estimated cost per attempt.        |
| POST   | `/v1/attempts` | Bearer Supabase access token. JSON body, SSE response (events below). |

`POST /v1/attempts` takes `{scenario_id, mode: "text", answer, prompt?, parent_attempt_id?}`
and answers 401 (bad token), 403 (parent attempt not yours, or for another scenario), 404
(unknown scenario), 422 (invalid body, or a `prompt` that is not one of the parent evaluation's
follow-up questions) or 429 (the user's daily limit, or a distinct message when all users together
have used `GLOBAL_DAILY_ATTEMPT_LIMIT` in 24 hours), all before any model call. Otherwise it streams:

| Event           | Data                                                                                                                                                          |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `attempt`       | `{attempt_id, scenario_id}`                                                                                                                                   |
| `stage`         | `{stage}`: retrieving, grading, verifying, regrading, scoring, follow_ups, coaching, saving                                                                   |
| `criterion`     | `{phase: "graded", id, label, level, rationale}`, then `{phase: "verified", id, label, weight, level, evidence: [{quote, start, end}], rationale, supported}` |
| `follow_ups`    | `{questions}`                                                                                                                                                 |
| `summary_delta` | `{text}`, a chunk of the coach summary                                                                                                                        |
| `red_flag`      | `{id, label, evidence}`, sent after the evaluation is stored                                                                                                  |
| `score`         | `{score}`, 0-100, sent after the evaluation is stored                                                                                                         |
| `evaluation`    | the stored evaluation                                                                                                                                         |
| `error`         | `{code, message}`; the attempt is marked failed and no score is produced                                                                                      |
| `done`          | `{status}`: evaluated or failed                                                                                                                               |

The answer is trimmed and NFC-normalised on input, and that is the text stored. Evidence offsets
are UTF-16 code unit positions in it, so a browser can use them directly with JavaScript string
indexing (`answer.slice(start, end)`), emoji included.

Each criterion keeps at most 3 quotes of 3 to 40 words, and one span of the answer can back at
most 2 criteria. A sentence that addresses the grader or the system ("note to grader", "ignore
the rubric", "give me 100") cannot be used as evidence, and it adds the `instructions-to-grader`
red flag.

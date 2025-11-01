# Salesly coach

FastAPI service that grades practice answers against a rubric and streams the feedback over
Server-Sent Events. It is the only writer of `attempts` and `evaluations`.

The model grades each criterion on a 0-3 level and must quote the answer; the service checks
every quote against the answer, re-grades unsupported criteria once, and computes the score
itself. See [docs/plan.md](../../docs/plan.md) for the architecture and API contract.

## Run

```sh
cp .env.example .env   # fill in DATABASE_URL, SUPABASE_URL and LLM_API_KEY
uv sync
uv run uvicorn --factory coach.main:app_from_env --reload
```

Or with Docker: `docker build -t salesly-coach . && docker run --env-file .env -p 8000:8000 salesly-coach`.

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
and answers 401 (bad token), 403 (parent attempt not yours), 404 (unknown scenario), 422
(invalid body) or 429 (daily limit), all before any model call. Otherwise it streams:

| Event           | Data                                                                                                                                                          |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `attempt`       | `{attempt_id, scenario_id}`                                                                                                                                   |
| `stage`         | `{stage}`: grading, verifying, regrading, scoring, follow_ups, coaching, saving                                                                               |
| `criterion`     | `{phase: "graded", id, label, level, rationale}`, then `{phase: "verified", id, label, weight, level, evidence: [{quote, start, end}], rationale, supported}` |
| `red_flag`      | `{id, label, evidence}`                                                                                                                                       |
| `score`         | `{score}`, 0-100                                                                                                                                              |
| `follow_ups`    | `{questions}`                                                                                                                                                 |
| `summary_delta` | `{text}`, a chunk of the coach summary                                                                                                                        |
| `evaluation`    | the stored evaluation                                                                                                                                         |
| `error`         | `{code, message}`; the attempt is marked failed and no score is produced                                                                                      |
| `done`          | `{status}`: evaluated or failed                                                                                                                               |

Evidence offsets are character positions in the submitted answer (after trimming surrounding
whitespace), ready for highlighting.

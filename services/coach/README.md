# Salesly coach

FastAPI service that grades practice answers against a rubric and streams the feedback over
Server-Sent Events. It is the only writer of `attempts` and `evaluations`.

The model grades each criterion on a 0-3 level and must quote the answer; the service checks
every quote against the answer, re-grades unsupported criteria once, and computes the score
itself. See [docs/plan.md](../../docs/plan.md) for the architecture and API contract.

Before grading, the coach embeds the answer locally (fastembed, `BAAI/bge-small-en-v1.5`, 384
dimensions, no API key) and retrieves two things with pgvector:

- the reference answer of the most similar other scenario of the same kind, shown to the grader
  as a calibration example. It is never evidence: quotes must come from the user's answer.
- the user's three most recent evaluated attempts on this or clearly similar scenarios, with their
  scores and weakest criteria, so the coach summary can say what improved or still repeats.

Retrieval is optional: if the model or the query fails, the attempt is graded without it.

Every user-scoped query sets `app.user_id` for its transaction first; the database policies for
the `salesly_coach` role match only that user's rows.

## Voice answers

Voice is enabled when `STT_API_KEY` is set (`/v1/config` reports `voice_enabled`). The browser
records the answer and posts it to `POST /v1/transcriptions` as the multipart field `audio`:

- webm, ogg, mp4, wav or mpeg, detected from the file's magic bytes; at most 10 MB and 180 s.
- The audio goes to an OpenAI-compatible transcription endpoint (Groq `whisper-large-v3-turbo`
  by default) with word timestamps. Audio and transcripts are never stored or logged; the
  multipart temp file is deleted when the request ends.
- The response is `{transcript, duration_seconds, words: [{word, start, end}], metrics}`, where
  `metrics` has words per minute, speaking time, fillers per 100 words with a count per filler
  (um, uh, erm, filler "like", you know, basically, actually, sort of, kind of, I mean,
  literally, sentence-initial "so"), pauses over 1.5 s with timestamps, and the longest
  stretch without one.

The user can edit the transcript, then submits it as an attempt with `mode: "voice"` and the
`metrics` object as `speech`. It is validated and stored on the attempt for the UI; it never
changes the score. Errors: 413 (too large), 415 (not audio), 422 (missing field or too long),
502 (transcription failed), 503 (voice disabled).

## Run

```sh
cp .env.example .env   # fill in DATABASE_URL, SUPABASE_URL and LLM_API_KEY
uv sync
uv run uvicorn --factory coach.main:app_from_env --reload
```

Embed the scenarios once after seeding (idempotent, only scenarios without an embedding; pass
`--refresh` after changing the model):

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

| Method | Path                 | Notes                                                                         |
| ------ | -------------------- | ----------------------------------------------------------------------------- |
| GET    | `/healthz`           | Liveness.                                                                     |
| GET    | `/v1/config`         | Models, daily limit, answer limit, estimated cost per attempt, voice_enabled. |
| POST   | `/v1/transcriptions` | Bearer token. Multipart `audio`; transcript and delivery metrics.             |
| POST   | `/v1/attempts`       | Bearer Supabase access token. JSON body, SSE response (events below).         |

`POST /v1/attempts` takes `{scenario_id, mode: "text" | "voice", answer, speech?, prompt?, parent_attempt_id?}`
and answers 401 (bad token), 403 (parent attempt not yours), 404 (unknown scenario), 422
(invalid body) or 429 (daily limit), all before any model call. Otherwise it streams:

| Event           | Data                                                                                                                                                          |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `attempt`       | `{attempt_id, scenario_id}`                                                                                                                                   |
| `stage`         | `{stage}`: retrieving, grading, verifying, regrading, scoring, follow_ups, coaching, saving                                                                   |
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

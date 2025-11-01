# Salesly coach

FastAPI service that grades what a seller says at one moment of a tech sales phone call against a
rubric and streams the feedback over Server-Sent Events. It is the only writer of `attempts` and
`evaluations`.

Prompts (version `v4`) frame every attempt as a live call with the scenario's buyer persona and
call stage: follow-up questions are the buyer's next line, in character, and the coach summary
speaks to spoken delivery (brevity, a question back, earning the next step). The learner's role,
product name and product summary reach the models only inside the nonce-fenced profile block;
system prompts carry the scenario template with its `{product}` placeholders, never the user's
values.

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

## Voice answers

Voice is enabled when `STT_API_KEY` is set (`/v1/config` reports `voice_enabled`). The browser
records the answer and posts it to `POST /v1/transcriptions` as the multipart field `audio`:

- webm, ogg, mp4, wav or mpeg, detected from the file's magic bytes; at most 3 MB and 180 s.
  3 MiB holds 180 s of browser Opus at 128 kbps (2.88 MB) plus container overhead. The body is
  counted as it streams, whatever `Content-Length` says.
- Each user may transcribe `DAILY_TRANSCRIPTION_LIMIT` times (default 60) in any rolling 24
  hours, reserved in Postgres before the paid call (429 when used up; a failed call still
  counts). A process runs at most 4 transcriptions at once and answers 503 beyond that.
- The audio goes to an OpenAI-compatible transcription endpoint (Groq `whisper-large-v3-turbo`
  by default) with word and segment timestamps, `language: en` and a disfluent prompt, without
  which Whisper drops "um" and "uh". Transcripts and metrics are English-only. A transcript
  without usable word timestamps is a 502. Audio and transcripts are never stored or logged.
- The response is `{transcript, duration_seconds, words: [{word, start, end}], metrics}`, where
  `metrics` has speaking time (excluding pauses over 1.5 s) and words per minute over it,
  fillers per 100 words with a count per filler (um, uh, erm, hesitant "like", you know, basically,
  actually, sort of, kind of, I mean, literally, "so" at the start of a sentence or segment),
  pauses over 1.5 s with timestamps, and the longest stretch without one. Literal uses such as
  "companies like yours", "do you know your churn rate" and "what I mean is" are not fillers.

The user can edit the transcript, then submits it as an attempt with `mode: "voice"` and the
`metrics` object as `speech`. It is validated (finite, bounded, internally consistent) and stored on the attempt for the UI; it never
changes the score. Errors: 413 (too large), 415 (not audio), 422 (missing field or too long),
502 (transcription failed), 503 (voice disabled).

## Run

`make dev` at the repository root runs the coach with the root `.env` and the local Supabase stack.
To run it alone, export that file first:

```sh
set -a && . ../../.env && set +a   # needs DATABASE_URL, SUPABASE_URL and LLM_API_KEY
uv sync
uv run uvicorn --factory coach.main:app_from_env --reload
```

Embed the scenarios once after seeding (idempotent, only scenarios without an embedding, archived
ones included; `make dev` runs it; pass `--refresh` after changing the model or the embedded text):

```sh
uv run python -m coach.embed_scenarios
```

Or with Docker (the image includes the embedding model): `docker build -t salesly-coach . && docker run --env-file ../../.env -p 8000:8000 salesly-coach`.

## Test

```sh
uv run pytest
uv run ruff check && uv run ruff format --check && uv run mypy
```

Tests use an in-memory repository and scripted models, so they need no database or API key.

## Calibration evals

`uv run python -m coach.evals` grades 35 hand-written answers to tech sales call moments, strong, mediocre, weak, edge cases and attacks,
through the real graph and checks each score against an expected range. It needs only the model
settings, works with a local Ollama model for free, and writes `evals/out/report.md` (gitignored;
`--write-report` also updates the committed `evals/report.md`). See
[docs/evals.md](../../docs/evals.md).

## Environment

Every variable is documented in the repository's single [.env.example](../../.env.example). The service refuses to start when
a required one is missing or invalid, and names the variable in the error.

For a slow local model, raising `LLM_TIMEOUT_SECONDS` (say to 300 for Ollama) is the only change
needed: when `PENDING_TIMEOUT_SECONDS` is unset it follows, as an evaluation's worst case (4
model calls x 3 tries x `LLM_TIMEOUT_SECONDS`) plus 60 s. Set it explicitly only to go higher;
a value at or below the worst case is refused with the minimum in the message.

## API

| Method | Path                 | Notes                                                                         |
| ------ | -------------------- | ----------------------------------------------------------------------------- |
| GET    | `/healthz`           | Liveness.                                                                     |
| GET    | `/v1/config`         | Models, daily limit, answer limit, estimated cost per attempt, voice_enabled. |
| POST   | `/v1/transcriptions` | Bearer token. Multipart `audio`; transcript and delivery metrics.             |
| POST   | `/v1/attempts`       | Bearer Supabase access token. JSON body, SSE response (events below).         |

`POST /v1/attempts` takes `{scenario_id, mode: "text" | "voice", answer, speech?, prompt?, parent_attempt_id?, round_id?}`
and answers, all before any model call:

- 401: bad token.
- 403: parent attempt not yours or for another scenario; `round is not yours`.
- 404: unknown scenario.
- 409: `profile incomplete` (product area, role of 2 to 60 characters, product name and product
  summary are all required); `round is complete`; `scenario already answered in this round`.
- 422: invalid body; a `prompt` that is not one of the parent evaluation's follow-up questions;
  `scenario is archived`; `scenario is not in this round`; `profile contains instructions to the
grader` (the injection detector scans the profile's text too).
- 429: the user's daily limit, or a distinct message when all users together have used
  `GLOBAL_DAILY_ATTEMPT_LIMIT` in 24 hours.

The stored `attempts.prompt` is the buyer's line rendered for the user's product by the database
function `render_scenario_text`, so history shows exactly what was answered even if the profile
changes later. Saving the evaluation of a round's last scenario sets `practice_rounds.completed_at`
in the same transaction. Otherwise it streams:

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

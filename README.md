# Salesly

Practise the moments of a tech sales phone call, from the cold open to the close, out loud or typed, and get feedback you can check: every rubric level is backed by a quote from your own answer.

[![CI](https://github.com/Sbrvl/salesly-oss/actions/workflows/ci.yml/badge.svg)](https://github.com/Sbrvl/salesly-oss/actions/workflows/ci.yml)
[![Evals](https://github.com/Sbrvl/salesly-oss/actions/workflows/evals.yml/badge.svg)](docs/evals.md)
[![Secret scan](https://github.com/Sbrvl/salesly-oss/actions/workflows/secret-scan.yml/badge.svg)](https://github.com/Sbrvl/salesly-oss/actions/workflows/secret-scan.yml)
[![Coverage web](https://img.shields.io/endpoint?url=https://raw.githubusercontent.com/Sbrvl/salesly-oss/badges/coverage-web.json)](.github/workflows/ci.yml)
[![Coverage coach](https://img.shields.io/endpoint?url=https://raw.githubusercontent.com/Sbrvl/salesly-oss/badges/coverage-coach.json)](.github/workflows/ci.yml)
[![Licence: MIT](https://img.shields.io/badge/licence-MIT-blue)](LICENSE)

![Answering a buyer on a tech sales call and watching the evidence-backed feedback arrive](docs/media/demo.gif)

A guest picks what they sell, names their product and answers a buyer on a discovery call, from the landing page to graded feedback in about 35 seconds ([video](docs/media/demo.mp4)). Recorded with `make dev` and a local model through Ollama; the grading wait is sped up six times.

[Quickstart](#quickstart) · [How evaluation works](#how-evaluation-works) · [Architecture](docs/architecture.md) · [Deploy](docs/deploy.md) · [Contributing](CONTRIBUTING.md)

## Why

Selling software, AI models, data or infrastructure over the phone comes down to a handful of moments: the first thirty seconds, the gatekeeper, the discovery questions, the engineer's hard technical question, the objection, the pricing pushback, procurement and the close. Practice tools tend to hand out a single number with a paragraph of generic advice, so you cannot tell what earned the score or what to change. Salesly grades each rubric criterion separately, shows the words from your answer that justify each level, and computes the score in code rather than asking the model for one. Then it gives you the buyer's next line, so the next rep is better than the last.

It is for SDRs and BDRs, account executives, sales engineers and founders selling technical products.

- 76 authored call moments across eight call stages and six product areas, each with a buyer persona and a rubric.
- Personalised: onboarding asks what you sell, your role and your product in one line. Buyers mention your product by name; the rubric and the scoring never change with it.
- Recommendations that explain themselves ("Why this one: ...") and random rounds of 3, 5 or 8 moments in call order, with a summary computed only from the stored scores.
- Answer out loud, like on the call, with an editable transcript and pace, filler and pause metrics, or type it.
- Retry with the buyer's follow-up and see, criterion by criterion, what changed.
- History, a weekly goal and progress by call stage and skill.
- Try it without an account: a guest session, upgraded to email when you want to keep it.

| Call stage  | Scenarios |     | Product area    | Scenarios |
| ----------- | --------: | --- | --------------- | --------: |
| Opener      |         6 |     | SaaS            |        12 |
| Gatekeeper  |         6 |     | AI              |        14 |
| Discovery   |        12 |     | Data            |        13 |
| Technical   |        10 |     | Security        |        14 |
| Objection   |        14 |     | Developer tools |        11 |
| Pricing     |        12 |     | Cloud           |        12 |
| Procurement |         6 |     |                 |           |
| Closing     |        10 |     |                 |           |

Counted from [supabase/data/tech_sales_scenarios.json](supabase/data/tech_sales_scenarios.json): 23 foundational, 34 intermediate and 19 advanced. The 83 scenarios from before the tech sales focus are archived, not deleted, so past attempts on them stay readable in history.

## How evaluation works

The coach runs one LangGraph pipeline per answer and streams each step to the browser over Server-Sent Events.

```
retrieve ─> grade ─> verify ─┬─> score ─┬─> follow_ups ─┬─> persist
                ^            │          └─> coach ──────┘
                └─ regrade <─┘ (once, for unsupported criteria)
```

1. **Retrieve.** The answer is embedded locally (fastembed, no API key). pgvector finds a strong reference answer to a similar scenario, for calibration, and your three most recent attempts at similar scenarios, for the summary.
2. **Grade.** One structured model call grades every criterion on four levels, Missing (0), Developing (1), Solid (2) and Strong (3), and must quote the answer for each level above Missing. Your answer is wrapped in random-nonce delimiters and treated as data, never as instructions.
3. **Verify.** Code, not the model, checks each quote against your answer (case, punctuation and spacing ignored; 90% token similarity). A level with no verified quote is re-graded once; if it is still unsupported it drops to Missing and is marked as such.
4. **Score.** Deterministic:

   ```
   score = clamp(round(100 × Σ(weightᵢ × levelᵢ / 3) / Σ weightᵢ) − min(10 × red flags, 30), 0, 100)
   ```

   Each scenario lists its red flags; one counts only with a verified quote.

5. **Follow-ups and coach**, in parallel: two or three questions that probe your weakest criteria, and a short summary that quotes your strongest line, rewrites your weakest one and mentions progress since your last attempts. The summary streams token by token.
6. **Persist.** The evaluation is stored with the model, prompt version, rubric version, token counts, cost and latency.

The model never produces the number, so the same verified levels always give the same score, and a score in the database is always one the pipeline computed. A failed model call fails the attempt visibly; there is no fallback score. Calibration runs a fixed set of graded answers against the real model on every push to `main` and nightly; see [docs/evals.md](docs/evals.md).

## Architecture

```mermaid
flowchart LR
  B[Browser] -->|pages, server actions| W["Web<br/>Next.js 16, apps/web"]
  W -->|"sign-in, reads under RLS"| S[("Supabase<br/>Auth + Postgres + pgvector")]
  W -->|"answer + user token, SSE back"| C["Coach<br/>FastAPI + LangGraph, services/coach"]
  C -->|"salesly_coach role, writes attempts and scores"| S
  C -->|"grading, follow-ups, summary"| L["LLM<br/>OpenRouter or Ollama"]
  C -.->|"voice, optional"| T["Speech-to-text<br/>Groq Whisper"]
```

The browser only talks to the web app. The web app never calls a model: it forwards the user's Supabase token to the coach and streams the coach's events back. The coach verifies the token, enforces a daily limit and is the only writer of attempts and evaluations, through a database role whose policies only reach the user it names. Details, data flow and trade-offs: [docs/architecture.md](docs/architecture.md).

## Quickstart

Needs Docker (Docker Desktop, OrbStack or colima), the [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started) 3.0+, Node.js 22.13+ with pnpm, and [uv](https://docs.astral.sh/uv/). `make setup` checks each one and says what is missing.

```sh
git clone https://github.com/Sbrvl/salesly-oss.git && cd salesly-oss
make setup     # checks prerequisites, creates .env, installs dependencies
# Put an OpenRouter key in .env (LLM_API_KEY), or switch to Ollama: see below
make dev       # Supabase, migrations, embeddings, coach on :8000, web on :3000
```

Open http://localhost:3000 and choose "Try one answer, no sign-up". Onboarding takes four short steps (what you sell, your role, your product, a weekly goal) and cannot be skipped: every scenario is written around your product. Sign-in emails go to the local mail viewer that `make dev` prints. The first run downloads the Supabase images and a 130 MB embedding model, so allow a few minutes.

**No API key at all.** Install [Ollama](https://ollama.com), pull a model that supports structured outputs, and in `.env` replace the OpenRouter block with the commented Ollama block:

```sh
ollama pull gemma4:26b-a4b-it-qat
```

This path was tested end to end: on an Apple-silicon laptop a graded answer took about two minutes, against a few seconds with the hosted defaults.

| Command       | What it does                                                               |
| ------------- | -------------------------------------------------------------------------- |
| `make dev`    | Everything above, with labelled coach and web logs                         |
| `make test`   | What CI runs: Vitest, pytest with the database tests, ruff, mypy and pgTAP |
| `make e2e`    | Playwright against the real stack with a mock LLM; no key needed           |
| `make evals`  | Calibration evals against the model in `.env` (a few cents)                |
| `make docker` | The coach and web as production containers, against local Supabase         |
| `make stop`   | Stops the containers and Supabase                                          |

## Configuration

Everything lives in one `.env` at the root, documented line by line in [.env.example](.env.example). Supabase values left empty are filled in from the local stack.

| Variable                                     | Required     | Default                           | What it is                                                   |
| -------------------------------------------- | ------------ | --------------------------------- | ------------------------------------------------------------ |
| `LLM_API_KEY`                                | yes          |                                   | Key for the OpenAI-compatible endpoint below                 |
| `LLM_BASE_URL`                               | no           | `https://openrouter.ai/api/v1`    | Any OpenAI-compatible chat completions endpoint              |
| `GRADER_MODEL`                               | no           | `openai/gpt-6.1-terra`            | Grades the rubric; needs structured outputs                  |
| `COACH_MODEL`                                | no           | `anthropic/claude-haiku-5.5`      | Follow-ups and the summary                                   |
| `MODEL_PRICES`                               | other models | built-in for the defaults         | USD per million tokens, for cost tracking                    |
| `SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`   | cloud only   | local stack                       | Supabase project URL                                         |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`       | cloud only   | local stack                       | Publishable key; RLS decides what each user reads            |
| `DATABASE_URL`                               | cloud only   | local stack, `salesly_coach` role | Coach's Postgres connection                                  |
| `STT_API_KEY`                                | no           | voice off                         | Speech-to-text key (Groq by default)                         |
| `DAILY_ATTEMPT_LIMIT`                        | no           | `30`                              | Attempts per user per rolling 24 hours, guests included      |
| `GLOBAL_DAILY_ATTEMPT_LIMIT`                 | no           | `2000`                            | Attempts by everyone per rolling 24 hours: the spend cap     |
| `DAILY_TRANSCRIPTION_LIMIT`                  | no           | `60`                              | Voice transcriptions per user per rolling 24 hours           |
| `LLM_MAX_CONCURRENCY`                        | no           | `4`                               | Model calls in flight per coach; `1` for Ollama              |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY`             | public sites | CAPTCHA off                       | Cloudflare Turnstile on guest sign-in, with Supabase CAPTCHA |
| `LANGFUSE_PUBLIC_KEY`, `LANGFUSE_SECRET_KEY` | no           | tracing off                       | Langfuse tracing of every model call                         |
| `WEB_PORT`, `COACH_PORT`                     | no           | `3000`, `8000`                    | Local ports                                                  |

### Getting keys

- **OpenRouter** (default LLM): create a key at [openrouter.ai/settings/keys](https://openrouter.ai/settings/keys) and set a credit limit on it. One key covers both default models.
- **Groq** (voice, optional): [console.groq.com/keys](https://console.groq.com/keys). Voice stays hidden until `STT_API_KEY` is set.
- **Langfuse** (tracing, optional): create a project at [cloud.langfuse.com](https://cloud.langfuse.com), then Settings, API keys. Traces include answers, so enable it only where your privacy policy allows.
- **Supabase cloud** (hosting): create a project, then follow [docs/deploy.md](docs/deploy.md) for migrations, the coach role and auth settings. Local development needs no Supabase account.

### What it costs

With the default models, a graded answer costs about one US cent: roughly 3,000 input and 1,200 output tokens for grading at $1 and $5 per million, plus two short coach calls at $0.10 and $0.50 per million (the estimate comes from the coach's price table, and Settings shows it). A re-grade of unsupported criteria adds part of a grading call. Embeddings run locally and are free. The daily limit caps one user at about 30 cents a day, and `GLOBAL_DAILY_ATTEMPT_LIMIT` caps everyone together: 2,000 attempts, about $19 a day, by default ([how to size it](docs/deploy.md#spend-cap)). The actual cost of every evaluation is stored with it, from OpenRouter's reported usage. With Ollama, it costs nothing but time.

## Screenshots

Captured from `make dev` grading with a local Ollama model. Every screen in light and dark, desktop and phone, with the pre-pivot set for comparison: [docs/screenshots](docs/screenshots/README.md).

|                                                                                                                |                                                                                                                        |
| -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| ![Landing page](docs/screenshots/landing-desktop-light.png)                                                    | ![Onboarding: what do you sell?](docs/screenshots/onboarding-1-desktop-light.png)                                      |
| ![A scenario: the buyer on the line and what they just said](docs/screenshots/workspace-desktop-light.png)     | ![Feedback: each level highlighted in the answer, and the criteria](docs/screenshots/attempt-detail-desktop-light.png) |
| ![A random round's summary, computed from the stored scores](docs/screenshots/round-summary-desktop-light.png) | ![Practice grouped by call stage, in dark mode](docs/screenshots/practice-desktop-dark.png)                            |
| ![History grouped by scenario, with random rounds](docs/screenshots/history-desktop-light.png)                 | ![Progress by call stage and skill](docs/screenshots/progress-desktop-light.png)                                       |

## Testing

- **Unit:** Vitest for the web app's logic (SSE parsing, the feedback reducer, highlighting, progress maths) and pytest for the coach (the graph with scripted models, evidence matching, scoring, auth, rate limits). Coverage is reported on every CI run; the web figure counts `lib/` and `hooks/`, while components and server actions are exercised end to end.
- **Database:** pgTAP tests prove every row level security policy, grant and function, and fail if a table ever lacks RLS.
- **End to end:** Playwright drives a production build against a real local Supabase (Auth, Postgres, RLS) and the real coach. What is replaced, exactly:
  - **The language model**, by a [deterministic mock](apps/web/e2e/mock-llm/server.py) that grades by quoting the typed answer. For answers that mention a "second look" it invents one quote, so the coach's evidence check rejects it and the regrade path runs for real.
  - **Two UI states, stubbed in the browser** with `page.route`: the daily limit (a canned 429; the coach's limiter has its own unit tests) and Retry after a failed send.

  The coach-down state is real: a second web server runs the same build with `COACH_URL` pointing at a closed port, and its route handler answers 502. The suite covers the landing page, guest onboarding with the mouse and with the keyboard alone, that onboarding cannot be skipped, the buyer's line naming the user's product, streamed feedback with evidence, the regrade, retrying with a follow-up, a full three-moment random round and resuming one from history, history, progress, settings, a phone viewport and dark mode.

- **Recommendation parity:** `lib/recommend.ts` ranks scenarios exactly like the database's `pick_round_scenarios`; a Vitest suite runs the same inputs through both against the local database (`make test-db`).

- **Evals:** calibration against the real model; see [docs/evals.md](docs/evals.md).

## Limitations

- Scores depend on the grader model. They are reproducible for a given set of verified levels, not across models; the model and prompt version are stored with each evaluation.
- Quote verification proves the words exist in the answer, not that they support the level. Calibration evals and the "I disagree with this score" button are how drift is caught.
- One moment at a time: you answer one line from the buyer, then their follow-up. There is no live back-and-forth roleplay yet, and it does not listen to real calls.
- Scenarios are authored, in English, and cover tech sales phone calls only. Every situation names the learner's own product and its one-line summary, and the product area shows only in the buyer and the moment, so a moment never describes a different product from the one the learner sells. The buyer's lines are written for the area, not for one product, so they stay generic.
- Guest sessions live in one browser until an email is added. Guests are rate-limited like everyone else; public deployments should also turn on Turnstile CAPTCHA ([deploy guide](docs/deploy.md)).
- Local models are slow and less consistent at structured grading than the hosted defaults.

## Roadmap

- Multi-turn roleplay where the buyer pushes back for several turns.
- Scenarios generated from a pasted job description or product page.
- Team views for managers and coaches.
- An MCP server so assistants can run practice sessions.

## Contributing and security

See [CONTRIBUTING.md](CONTRIBUTING.md) for setup, tests and the PR process, and [SECURITY.md](SECURITY.md) to report a vulnerability. Design decisions and their trade-offs are recorded in [docs/decisions.md](docs/decisions.md).

## Licence

[MIT](LICENSE)

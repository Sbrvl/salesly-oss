# Contributing

Thanks for helping. Bug reports, scenarios, rubric fixes and code are all welcome. For anything
larger than a small fix, open an issue first so we can agree on the approach.

## Set up

Follow the [quickstart](README.md#quickstart): `make setup`, an LLM in `.env` (or the Ollama
block), then `make dev`. `make` lists every command. Git hooks (lefthook) run gitleaks, Prettier
and ESLint on commit.

## Layout

| Path             | What lives there                                                                   |
| ---------------- | ---------------------------------------------------------------------------------- |
| `apps/web`       | Next.js app; unit tests next to the code (`*.test.ts`), Playwright tests in `e2e/` |
| `services/coach` | FastAPI coach; tests in `tests/`, calibration set in `evals/`                      |
| `supabase`       | Migrations, policy tests (`tests/`), scenario data (`data/`)                       |
| `docs`           | Plan, decisions, architecture, deploy guide, evals report                          |

## Tests

```sh
make test        # Vitest, pytest + ruff + mypy, pgTAP
make e2e         # Playwright against the local stack with a mock LLM
pnpm lint && pnpm typecheck && pnpm format:check
```

What a change needs:

- **Web logic:** a Vitest test. **A user flow:** a Playwright test in `apps/web/e2e`. Use roles and
  accessible names, not CSS selectors. If the coach's prompts change shape, update
  `e2e/mock-llm/server.py`.
- **Coach:** pytest with the scripted models in `tests/fakes.py`; `mypy --strict` must pass.
- **Database:** a new migration (never edit an applied one), a pgTAP test for every new policy or
  grant, and an updated privilege snapshot (`supabase/tests/011_privilege_snapshot.sql`).
- **Prompts or grading:** bump `PROMPT_VERSION` and run `make evals`; include the before and after
  report in the PR.
- **Scenarios:** see [Adding a scenario](#adding-a-scenario).

## Adding a scenario

Scenarios are moments of a tech sales phone call. They live in one file,
`supabase/data/tech_sales_scenarios.json`, and a script turns it into a migration.

1. Add an object to the array with a new, kebab-case `slug` (by convention
   `<call_stage>-<product_area>-<short-name>`) and these fields:
   - `call_stage`: `opener`, `gatekeeper`, `discovery`, `technical`, `objection`, `pricing`,
     `procurement` or `closing`.
   - `product_area`: `saas`, `ai`, `data`, `security`, `devtools` or `cloud`.
   - `buyer_persona`: who is on the line, for example "VP of Engineering at a 300-person fintech".
   - `title`, `topic`, `skill` and `difficulty` (1 foundational, 2 intermediate, 3 advanced).
   - `situation` (the context before the call) and `prompt` (what the buyer just said, in their
     words). Write `{product}` where the learner's product name goes and `{product_summary}` for
     their one-line description; the database fills them in, with a neutral fallback.
   - `criteria` (label, description, weight 1 to 3), `red_flags` and a `reference_answer` that
     would earn Strong on every criterion. It is shown as the "Example answer".
2. Run `python3 supabase/scripts/build_scenarios.py` to regenerate the scenario migration, then
   `supabase migration up` and `make test-db`. CI fails if the migration is stale.
3. To retire a scenario, remove it from the file: the migration archives it instead of deleting
   it, so attempts on it stay readable and are labelled "Retired scenario" in history.

## Commits

[Conventional Commits](https://www.conventionalcommits.org): `type(scope): summary`, in the
imperative, lower case, no full stop. Types: `feat`, `fix`, `docs`, `test`, `refactor`,
`perf`, `build`, `ci`, `chore`. Scopes: `web`, `coach`, `db`. For example
`fix(coach): match quotes across curly apostrophes`. The body explains why, not what.

## Pull requests

- One concern per PR, small enough to review in one sitting. Split refactors from behaviour
  changes.
- Fill in the template: why, what, how you tested it, and screenshots for anything visible, in
  light and dark mode.
- CI must be green: formatting, lint, types, unit, policy and end-to-end tests, the coach image
  build and the secret scan.
- A maintainer reviews every PR. Reply to each comment with a fix or a reason; resolve threads once
  addressed.
- Record significant design choices in [docs/decisions.md](docs/decisions.md), with the options you
  rejected.

## Reporting security issues

Do not open a public issue. See [SECURITY.md](SECURITY.md).

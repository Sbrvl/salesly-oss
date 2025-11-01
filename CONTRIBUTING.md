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
- **Scenarios:** edit `supabase/data`, then run `python3 supabase/scripts/build_scenarios.py` to
  regenerate the seed migration. CI fails if it is stale.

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

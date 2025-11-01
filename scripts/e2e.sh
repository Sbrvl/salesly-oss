#!/usr/bin/env bash
# make e2e: Playwright against the local Supabase stack, the real coach and a mock LLM
# (apps/web/e2e/mock-llm), so no key is needed. Extra arguments go to playwright test.
set -euo pipefail
cd "$(dirname "$0")/.."

bash scripts/supabase-start.sh >/dev/null
# shellcheck source=scripts/local-env.sh
. scripts/local-env.sh
(cd services/coach && uv run --quiet python -m coach.embed_scenarios >/dev/null)

if [ -n "${CI:-}" ]; then
  pnpm --filter @salesly/web exec playwright install --with-deps chromium
else
  pnpm --filter @salesly/web exec playwright install chromium
fi
cd apps/web && pnpm exec playwright test "$@"

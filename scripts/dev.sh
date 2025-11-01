#!/usr/bin/env bash
# make dev: local Supabase, migrations, scenario embeddings, then the coach and the web app.
set -euo pipefail
cd "$(dirname "$0")/.."

[ -f .env ] || { echo "No .env yet. Run: make setup"; exit 1; }

echo "==> Starting the local Supabase stack (the first run downloads images, a few minutes)"
bash scripts/supabase-start.sh

# shellcheck source=scripts/local-env.sh
. scripts/local-env.sh

if [ -z "${LLM_API_KEY:-}" ]; then
  cat <<'EOF'
LLM_API_KEY is empty in .env. Either:
  - OpenRouter: set LLM_API_KEY to your key (https://openrouter.ai/settings/keys), or
  - Ollama, no key: follow the "Zero-key alternative" block in .env.
EOF
  exit 1
fi

echo "==> Embedding scenarios (the first run downloads a 130 MB model)"
(cd services/coach && uv run --quiet python -m coach.embed_scenarios >/dev/null)

prefix() { # prefix <label> <colour>: label every line, unbuffered
  if [ -t 1 ]; then
    awk -v p="$(printf '\033[%sm%-6s\033[0m| ' "$2" "$1")" '{ print p $0; fflush() }'
  else
    awk -v p="$(printf '%-6s| ' "$1")" '{ print p $0; fflush() }'
  fi
}

# Each server runs in its own process group (job control), so the trap stops exactly what this
# script started, pipelines and reloaders included, and never make or whatever launched it.
set -m
pids=()
stop() {
  trap - EXIT INT TERM
  for pid in "${pids[@]}"; do kill -TERM -- "-$pid" 2>/dev/null || true; done
  wait 2>/dev/null || true
}
trap stop EXIT INT TERM

(cd services/coach && uv run --quiet uvicorn --factory coach.main:app_from_env \
  --host 127.0.0.1 --port "$COACH_PORT" --reload --reload-dir src 2>&1 | prefix coach 36) &
pids+=("$!")
(pnpm --filter @salesly/web exec next dev --port "$WEB_PORT" 2>&1 | prefix web 35) &
pids+=("$!")
set +m

studio=$(supabase status -o env 2>/dev/null | sed -n 's/^STUDIO_URL="\(.*\)"$/\1/p')
mail=$(supabase status -o env 2>/dev/null | sed -n 's/^MAILPIT_URL="\(.*\)"$/\1/p')
cat <<EOF

  Salesly      http://localhost:$WEB_PORT
  Coach API    http://127.0.0.1:$COACH_PORT/docs
  Studio       $studio
  Sign-in mail $mail

  Ctrl+C stops the web app and the coach; make stop also stops Supabase.

EOF
wait

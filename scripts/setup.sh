#!/usr/bin/env bash
# make setup: check prerequisites, create .env, install web and coach dependencies.
set -euo pipefail
cd "$(dirname "$0")/.."

missing=0
need() { # need <command> <why> <how to install>
  if ! command -v "$1" >/dev/null 2>&1; then
    printf '  missing: %-9s %s. Install: %s\n' "$1" "$2" "$3"
    missing=1
  fi
}

echo "==> Checking prerequisites"
need docker "runs the local Supabase stack" "https://docs.docker.com/get-docker/ (or colima, OrbStack)"
need supabase "Supabase CLI" "https://supabase.com/docs/guides/local-development/cli/getting-started"
need node "Node.js 22.13 or later" "https://nodejs.org"
need pnpm "web dependencies" "corepack enable pnpm, or https://pnpm.io/installation"
need uv "Python 3.13 and coach dependencies" "https://docs.astral.sh/uv/getting-started/installation/"
if command -v node >/dev/null 2>&1; then
  node -e 'const [a,b]=process.versions.node.split(".").map(Number); process.exit(a>22||(a===22&&b>=13)?0:1)' ||
    { echo "  node $(node -v) is too old: Salesly needs 22.13 or later."; missing=1; }
fi
if command -v supabase >/dev/null 2>&1; then
  # CI tests against 3.x; `status -o env` has printed PUBLISHABLE_KEY since 2.45, and v3 changed
  # command targeting and config precedence, so 2.x is not supported.
  sb_version=$(supabase --version 2>/dev/null | grep -Eo '[0-9]+\.[0-9]+\.[0-9]+' | head -1)
  if [ "${sb_version%%.*}" -lt 3 ] 2>/dev/null || [ -z "$sb_version" ]; then
    echo "  supabase ${sb_version:-unknown} is too old: Salesly needs Supabase CLI 3.0 or later."
    echo "    Upgrade: brew upgrade supabase, or npm i -g supabase@latest (see the CLI install docs)."
    missing=1
  fi
fi
if command -v docker >/dev/null 2>&1 && ! docker info >/dev/null 2>&1; then
  echo "  docker is installed but not running: start Docker Desktop, colima or OrbStack."
  missing=1
fi
[ "$missing" = 0 ] || { echo "Fix the above, then run make setup again."; exit 1; }
echo "  all found"

if [ ! -f .env ]; then
  cp .env.example .env
  echo "==> Created .env from .env.example"
else
  echo "==> Keeping your existing .env"
fi

echo "==> Installing web dependencies"
pnpm install --frozen-lockfile

echo "==> Installing coach dependencies"
(cd services/coach && uv sync --locked)

if ! grep -q '^LLM_API_KEY=.' .env; then
  cat <<'EOF'

Almost there. Set an LLM in .env, then run make dev:
  - OpenRouter: put your key in LLM_API_KEY (https://openrouter.ai/settings/keys), or
  - Ollama, no key: follow the "Zero-key alternative" block in .env.
EOF
else
  echo; echo "Done. Next: make dev"
fi

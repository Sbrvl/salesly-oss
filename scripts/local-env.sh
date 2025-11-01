# Sourced, not run: exports .env, then fills every empty Supabase setting from the local stack.
# Used by scripts/dev.sh, scripts/e2e.sh and the Makefile.

set -a
# shellcheck disable=SC1091
[ -f .env ] && . ./.env
set +a

if sb_status=$(supabase status -o env 2>/dev/null); then
  api_url=$(printf '%s\n' "$sb_status" | sed -n 's/^API_URL="\(.*\)"$/\1/p')
  db_url=$(printf '%s\n' "$sb_status" | sed -n 's/^DB_URL="\(.*\)"$/\1/p')
  publishable_key=$(printf '%s\n' "$sb_status" | sed -n 's/^PUBLISHABLE_KEY="\(.*\)"$/\1/p')
  : "${SUPABASE_URL:=$api_url}"
  : "${NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:=$publishable_key}"
  # supabase/seed.sql gives salesly_coach this password on local stacks only.
  : "${DATABASE_URL:=$(printf '%s' "$db_url" | sed 's#//postgres:postgres@#//salesly_coach:salesly-coach-local-dev@#')}"
  if [ -z "$api_url" ] || [ -z "$publishable_key" ]; then
    echo "supabase status did not report API_URL and PUBLISHABLE_KEY: the Supabase CLI is too old" \
      "(Salesly needs 3.0 or later). Upgrade it, then run make setup." >&2
    return 1 2>/dev/null || exit 1
  fi
fi

: "${WEB_PORT:=3000}"
: "${COACH_PORT:=8000}"
: "${NEXT_PUBLIC_SUPABASE_URL:=${SUPABASE_URL:-}}"
: "${COACH_URL:=http://127.0.0.1:$COACH_PORT}"
export SUPABASE_URL NEXT_PUBLIC_SUPABASE_URL NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY DATABASE_URL WEB_PORT COACH_PORT COACH_URL

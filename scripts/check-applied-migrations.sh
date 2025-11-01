#!/usr/bin/env bash
# Fails when a migration that is on main was edited, renamed or deleted on this branch. An applied
# migration is never re-run, so an edit would silently skip the change on every database that
# already has it: put the change in a new migration instead.
set -euo pipefail

base="${1:-origin/main}"
if [ "$base" = "origin/main" ]; then
  git fetch --no-tags --depth=1 --quiet origin +refs/heads/main:refs/remotes/origin/main
fi

changed=$(git diff --name-only --diff-filter=MDR "$base" -- supabase/migrations)
if [ -n "$changed" ]; then
  echo "migrations on $base must not change; put the change in a new migration:" >&2
  echo "$changed" >&2
  exit 1
fi
echo "no migration on $base changed"

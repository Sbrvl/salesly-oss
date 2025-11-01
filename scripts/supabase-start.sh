#!/usr/bin/env bash
# Starts the local Supabase stack (idempotent) without the services Salesly does not use, then
# applies migrations added since the stack was created.
set -euo pipefail
cd "$(dirname "$0")/.."
supabase start -x realtime,storage-api,imgproxy,edge-runtime,logflare,vector,supavisor
supabase migration up

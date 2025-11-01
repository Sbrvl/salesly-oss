-- Metered work that leaves no attempt behind, counted per user so quotas hold across restarts
-- and replicas. Today: one row per transcription, reserved before the paid provider call.

create table public.usage_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('transcription')),
  created_at timestamptz not null default now()
);

create index usage_events_user_kind_created_at_idx
on public.usage_events (user_id, kind, created_at desc);

alter table public.usage_events enable row level security;

-- Users and anon get nothing; the coach reads and records only the current user's rows.
grant select, insert (user_id, kind) on public.usage_events to salesly_coach;

create policy "coach reads the current user's usage" on public.usage_events
for select to salesly_coach
using (user_id = nullif((select current_setting('app.user_id', true)), '')::uuid);

create policy "coach records usage for the current user" on public.usage_events
for insert to salesly_coach
with check (user_id = nullif((select current_setting('app.user_id', true)), '')::uuid);

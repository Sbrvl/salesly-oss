-- Trust model: users read their own rows through RLS and write only their profile and their
-- feedback. The coach service is the only writer of attempts and evaluations, so a stored score
-- is always one the grader produced. Nothing below grants anything to anon.

revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke execute on functions from public, anon, authenticated;

alter table public.profiles enable row level security;
alter table public.scenarios enable row level security;
alter table public.attempts enable row level security;
alter table public.evaluations enable row level security;
alter table public.evaluation_feedback enable row level security;

-- Users

grant select on public.profiles to authenticated;
grant update (display_name, focus, role_title, context, weekly_goal, onboarded_at) on public.profiles to authenticated;

create policy "users read their own profile" on public.profiles
for select to authenticated
using (id = (select auth.uid()));

create policy "users update their own profile" on public.profiles
for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

-- Anonymous Supabase sign-ins also have the authenticated role, so a first rep needs no account.
grant select on public.scenarios to authenticated;

create policy "signed-in users read scenarios" on public.scenarios
for select to authenticated
using (true);

grant select on public.attempts to authenticated;

create policy "users read their own attempts" on public.attempts
for select to authenticated
using (user_id = (select auth.uid()));

grant select on public.evaluations to authenticated;

create policy "users read evaluations of their own attempts" on public.evaluations
for select to authenticated
using (
  exists (
    select 1 from public.attempts a
    where a.id = evaluations.attempt_id and a.user_id = (select auth.uid())
  )
);

grant select on public.evaluation_feedback to authenticated;
grant insert (attempt_id, agrees, note) on public.evaluation_feedback to authenticated;
grant update (agrees, note) on public.evaluation_feedback to authenticated;

create policy "users read their own feedback" on public.evaluation_feedback
for select to authenticated
using (user_id = (select auth.uid()));

create policy "users give feedback on evaluations of their own attempts" on public.evaluation_feedback
for insert to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.attempts a
    where a.id = evaluation_feedback.attempt_id and a.user_id = (select auth.uid())
  )
);

create policy "users update their own feedback" on public.evaluation_feedback
for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

-- Coach service

-- Roles are cluster-wide and outlive a database reset, so create it only once.
do $$
begin
  if not exists (select from pg_roles where rolname = 'salesly_coach') then
    create role salesly_coach nologin nobypassrls;
  end if;
end;
$$;

grant usage on schema public, extensions to salesly_coach;

grant select, update (embedding) on public.scenarios to salesly_coach;
grant select, insert, update (status, embedding) on public.attempts to salesly_coach;
grant select, insert on public.evaluations to salesly_coach;
-- id is needed to look a profile up; display name and timestamps stay private.
grant select (id, focus, role_title, context) on public.profiles to salesly_coach;

create policy "coach reads scenarios" on public.scenarios
for select to salesly_coach using (true);

create policy "coach stores scenario embeddings" on public.scenarios
for update to salesly_coach using (true) with check (true);

create policy "coach reads attempts" on public.attempts
for select to salesly_coach using (true);

create policy "coach records attempts" on public.attempts
for insert to salesly_coach with check (true);

create policy "coach updates attempt status and embedding" on public.attempts
for update to salesly_coach using (true) with check (true);

create policy "coach reads evaluations" on public.evaluations
for select to salesly_coach using (true);

create policy "coach records evaluations" on public.evaluations
for insert to salesly_coach with check (true);

create policy "coach reads profiles" on public.profiles
for select to salesly_coach using (true);

-- Account deletion

create function public.delete_my_account()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from auth.users where id = auth.uid();
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

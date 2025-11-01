-- Test helpers shared by every test file. Unlike the other files this one is not rolled back,
-- so it runs first and the helpers exist for the rest of the run.
create extension if not exists pgtap with schema extensions;

create schema if not exists tests;
grant usage on schema tests to public;

-- postgres administers the coach role but needs SET on it to run tests as the coach.
grant salesly_coach to postgres with inherit false, set true;

-- Deterministic ids let any test refer to a user by name, whatever role it runs as.
create or replace function tests.uid(name text)
returns uuid
language sql
immutable
as $$
  select md5(name)::uuid;
$$;

create or replace function tests.create_user(name text)
returns uuid
language sql
as $$
  insert into auth.users (id, aud, role, email, raw_user_meta_data)
  values (tests.uid(name), 'authenticated', 'authenticated', name || '@example.test', jsonb_build_object('full_name', initcap(name)))
  returning id;
$$;

create or replace function tests.authenticate_as(name text)
returns void
language sql
as $$
  select set_config('role', 'authenticated', true);
  select set_config('request.jwt.claims', json_build_object('sub', tests.uid(name), 'role', 'authenticated')::text, true);
$$;

create or replace function tests.authenticate_as_anon()
returns void
language sql
as $$
  select set_config('role', 'anon', true);
  select set_config('request.jwt.claims', '{"role": "anon"}', true);
$$;

-- Acts as the coach service; with a name, scoped to that user as the coach does per transaction.
create or replace function tests.authenticate_as_coach(name text default null)
returns void
language sql
as $$
  select set_config('role', 'salesly_coach', true);
  select set_config('request.jwt.claims', '', true);
  select set_config('app.user_id', coalesce(tests.uid(name)::text, ''), true);
$$;

-- Creates an attempt on a seeded scenario, with an evaluation when a score is given.
create or replace function tests.create_attempt(
  owner uuid,
  score smallint default null,
  attempted_at timestamptz default now(),
  scenario_slug text default 'interview-tell-me-about-yourself'
)
returns uuid
language plpgsql
as $$
declare
  new_attempt_id uuid;
begin
  insert into public.attempts (user_id, scenario_id, mode, prompt, answer, status, created_at)
  select owner, s.id, 'text', s.prompt, 'A practice answer.',
    case when score is null then 'pending' else 'evaluated' end::public.attempt_status, attempted_at
  from public.scenarios s
  where s.slug = scenario_slug
  returning id into new_attempt_id;

  if score is not null then
    insert into public.evaluations
      (attempt_id, score, criteria, red_flags, follow_ups, summary, model, prompt_version, rubric_version)
    values (new_attempt_id, score, '[]', '[]', '[]', 'A summary.', 'test-model', 'test', 1);
  end if;

  return new_attempt_id;
end;
$$;

-- Fills the profile fields practice requires (D21).
create or replace function tests.complete_profile(
  name text,
  area text default 'ai',
  role text default 'Account executive'
)
returns void
language sql
as $$
  update public.profiles
  set product_area = area, role_title = role, product_name = 'Northwind Vector DB',
      product_summary = 'A vector database for retrieval-augmented search'
  where id = tests.uid(name);
$$;

select plan(1);
select has_function('tests', 'create_attempt', 'test helpers are installed');
select * from finish();

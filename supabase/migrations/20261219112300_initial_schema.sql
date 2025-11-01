create extension if not exists vector with schema extensions;

create type public.scenario_kind as enum ('sales', 'interview');
create type public.answer_mode as enum ('text', 'voice');
create type public.attempt_status as enum ('pending', 'evaluated', 'failed');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  focus public.scenario_kind not null default 'sales',
  role_title text check (char_length(role_title) <= 120),
  -- What the user sells, or the job they are preparing for; it grounds feedback in their situation.
  context text check (char_length(context) <= 1000),
  weekly_goal smallint not null default 3 check (weekly_goal between 1 and 14),
  onboarded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'), 80));
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.create_profile_for_new_user();

create table public.scenarios (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  kind public.scenario_kind not null,
  title text not null,
  topic text not null,
  -- The primary competency the scenario trains; progress is reported per skill.
  skill text not null,
  difficulty smallint not null check (difficulty between 1 and 3),
  situation text not null,
  -- The customer statement or interview question the user answers.
  prompt text not null,
  -- IS TRUE: a missing key yields NULL, and a CHECK that evaluates to NULL would pass.
  rubric jsonb not null check ((
    jsonb_typeof(rubric -> 'criteria') = 'array'
    and rubric -> 'criteria' <> '[]'::jsonb
    and jsonb_typeof(rubric -> 'red_flags') = 'array'
  ) is true),
  reference_answer text not null,
  rubric_version smallint not null default 1,
  embedding extensions.vector(384),
  created_at timestamptz not null default now()
);

create index scenarios_embedding_idx on public.scenarios
using hnsw (embedding extensions.vector_cosine_ops);

create table public.attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  scenario_id uuid not null references public.scenarios (id),
  parent_attempt_id uuid,
  mode public.answer_mode not null,
  -- The exact prompt answered: the scenario prompt, or a follow-up question on a retry.
  prompt text not null,
  answer text not null check (char_length(answer) between 1 and 6000),
  -- Delivery metrics for voice answers (pace, filler words, pauses).
  speech jsonb check (jsonb_typeof(speech) = 'object'),
  status public.attempt_status not null default 'pending',
  embedding extensions.vector(384),
  created_at timestamptz not null default now(),
  unique (id, user_id, scenario_id),
  -- Composite key: a retry chain stays within one user and one scenario.
  foreign key (parent_attempt_id, user_id, scenario_id) references public.attempts (id, user_id, scenario_id)
    on delete set null (parent_attempt_id)
);

create index attempts_user_id_created_at_idx on public.attempts (user_id, created_at desc);
create index attempts_scenario_id_idx on public.attempts (scenario_id);
create index attempts_parent_chain_idx on public.attempts (parent_attempt_id, user_id, scenario_id);
-- No ANN index on attempts.embedding: similarity search is always within one user's few hundred
-- rows, where an exact sort is correct and an HNSW post-filter would silently return fewer rows.

create table public.evaluations (
  attempt_id uuid primary key references public.attempts (id) on delete cascade,
  score smallint not null check (score between 0 and 100),
  criteria jsonb not null check (jsonb_typeof(criteria) = 'array'),
  red_flags jsonb not null check (jsonb_typeof(red_flags) = 'array'),
  follow_ups jsonb not null check (jsonb_typeof(follow_ups) = 'array'),
  summary text not null,
  model text not null,
  prompt_version text not null,
  rubric_version smallint not null,
  input_tokens integer check (input_tokens >= 0),
  output_tokens integer check (output_tokens >= 0),
  cost_usd numeric(10, 6) check (cost_usd >= 0),
  latency_ms integer check (latency_ms >= 0),
  trace_id text,
  created_at timestamptz not null default now()
);

create table public.evaluation_feedback (
  attempt_id uuid primary key references public.evaluations (attempt_id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  agrees boolean not null,
  note text check (char_length(note) <= 1000),
  created_at timestamptz not null default now()
);

create index evaluation_feedback_user_id_idx on public.evaluation_feedback (user_id);

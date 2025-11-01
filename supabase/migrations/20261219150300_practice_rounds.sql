-- Random rounds: a reproducible set of 3 to 8 moments picked on the server from the user's own
-- profile and history (docs/architecture.md, "Choosing scenarios"). apps/web/lib/recommend.ts
-- implements the same ranking for single "next" picks; change both together.

create table public.practice_rounds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Below 2^53 so JavaScript reads it exactly.
  seed bigint not null check (seed between 0 and 9007199254740991),
  size smallint not null check (size between 3 and 8),
  -- In call order (opener to closing), so a round plays like one call.
  scenario_ids uuid[] not null check (cardinality(scenario_ids) = size),
  created_at timestamptz not null default now(),
  -- Set by the coach once every scenario in the round has an evaluated attempt.
  completed_at timestamptz,
  unique (id, user_id)
);

create index practice_rounds_user_id_created_at_idx on public.practice_rounds (user_id, created_at desc);

alter table public.attempts
  add column round_id uuid,
  -- Composite: an attempt can only belong to a round of the same user.
  add constraint attempts_round_fkey foreign key (round_id, user_id)
    references public.practice_rounds (id, user_id) on delete set null (round_id);

-- One graded answer per moment of a round; the coach checks first and answers 409.
create unique index attempts_one_evaluated_per_round_scenario
on public.attempts (round_id, scenario_id) where round_id is not null and status = 'evaluated';

-- The ranking, as the calling user (security invoker: RLS shows only their own history).
--   pool: active scenarios in the profile's product area; all active scenarios when the area
--         has fewer than size (the round then shows scenarios from other areas).
--   level: starts at 1; walking the user's evaluated attempts oldest first, a score at the
--         current level counts up (>= 70) or down (< 40); the second up moves the level up one
--         (max 3), the second down moves it down one (min 1); both counts reset on a move.
--   weakest skill: lowest average score over evaluated attempts on active scenarios, ties by
--         skill name; none without attempts.
--   rank: not attempted in the last 7 days first, then |difficulty - level|, then
--         floor(h / weight), then id, where h is the first 8 hex digits of
--         md5('<seed>:<scenario id>') as an integer and weight = stage weight (3 for the role's
--         stages, else 1) times 2 for the weakest skill.
--   round: the first size by rank, ordered by call stage, then rank.
create function public.pick_round_scenarios(p_seed bigint, p_size integer)
returns uuid[]
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_profile record;
  v_stages text[];
  v_level integer := 1;
  v_up integer := 0;
  v_down integer := 0;
  v_weakest text;
  v_all_areas boolean;
  v_attempt record;
  v_ids uuid[];
begin
  if p_size is null or p_size not between 3 and 8 then
    raise exception 'round size must be 3 to 8' using errcode = '22023';
  end if;

  select product_area, role_title, product_name, product_summary into v_profile
  from public.profiles where id = v_user;
  if v_profile.product_area is null or v_profile.product_name is null
     or v_profile.product_summary is null
     or coalesce(char_length(btrim(v_profile.role_title)), 0) not between 2 and 60 then
    raise exception 'profile incomplete' using errcode = '22023';
  end if;

  v_stages := case lower(btrim(v_profile.role_title))
    when 'sdr/bdr' then array['opener', 'gatekeeper', 'discovery', 'objection']
    when 'account executive' then array['discovery', 'objection', 'pricing', 'closing']
    when 'sales engineer' then array['technical', 'procurement', 'discovery', 'objection']
    else array[]::text[]  -- founders and any other role: every stage weighs the same
  end;

  for v_attempt in
    select s.difficulty, e.score
    from public.attempts a
    join public.evaluations e on e.attempt_id = a.id
    join public.scenarios s on s.id = a.scenario_id
    where a.user_id = v_user
    order by a.created_at, a.id
  loop
    if v_attempt.difficulty = v_level then
      if v_attempt.score >= 70 then
        v_up := v_up + 1;
      elsif v_attempt.score < 40 then
        v_down := v_down + 1;
      end if;
      if v_up = 2 then
        v_level := least(v_level + 1, 3);
        v_up := 0;
        v_down := 0;
      elsif v_down = 2 then
        v_level := greatest(v_level - 1, 1);
        v_up := 0;
        v_down := 0;
      end if;
    end if;
  end loop;

  select s.skill into v_weakest
  from public.attempts a
  join public.evaluations e on e.attempt_id = a.id
  join public.scenarios s on s.id = a.scenario_id
  where a.user_id = v_user and s.archived_at is null
  group by s.skill
  order by avg(e.score), s.skill
  limit 1;

  v_all_areas := (
    select count(*) < p_size from public.scenarios
    where archived_at is null and product_area = v_profile.product_area
  );

  select array_agg(ranked.id order by ranked.stage_order, ranked.position) into v_ids
  from (
    select
      c.id,
      array_position(
        array['opener', 'gatekeeper', 'discovery', 'technical', 'objection', 'pricing', 'procurement', 'closing'],
        c.call_stage
      ) as stage_order,
      row_number() over (order by c.recent, c.distance, c.draw, c.id) as position
    from (
      select
        s.id,
        s.call_stage,
        exists (
          select 1 from public.attempts a
          where a.user_id = v_user and a.scenario_id = s.id and a.created_at > now() - interval '7 days'
        ) as recent,
        abs(s.difficulty - v_level) as distance,
        ('x' || lpad(substr(md5(p_seed::text || ':' || s.id::text), 1, 8), 16, '0'))::bit(64)::bigint
          / ((case when s.call_stage = any (v_stages) then 3 else 1 end)
             * (case when s.skill = v_weakest then 2 else 1 end)) as draw
      from public.scenarios s
      where s.archived_at is null and (v_all_areas or s.product_area = v_profile.product_area)
    ) c
    order by position
    limit p_size
  ) ranked;

  return v_ids;
end;
$$;

create function public.start_round(size integer default 5)
returns public.practice_rounds
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  v_seed bigint := floor(random() * 9007199254740991)::bigint;
  v_round public.practice_rounds;
begin
  insert into public.practice_rounds (seed, size, scenario_ids)
  values (v_seed, start_round.size, public.pick_round_scenarios(v_seed, start_round.size))
  returning * into v_round;
  return v_round;
end;
$$;

revoke execute on function public.pick_round_scenarios(bigint, integer) from public, anon;
revoke execute on function public.start_round(integer) from public, anon;
grant execute on function public.pick_round_scenarios(bigint, integer) to authenticated;
grant execute on function public.start_round(integer) to authenticated;

alter table public.practice_rounds enable row level security;

grant select on public.practice_rounds to authenticated;
grant insert (seed, size, scenario_ids) on public.practice_rounds to authenticated;

create policy "users read their own rounds" on public.practice_rounds
for select to authenticated
using (user_id = (select auth.uid()));

-- A user may choose a seed but never the scenarios: the row must hold the server's pick for it.
create policy "users start their own rounds" on public.practice_rounds
for insert to authenticated
with check (
  user_id = (select auth.uid())
  and scenario_ids = public.pick_round_scenarios(seed, size)
);

grant select, update (completed_at) on public.practice_rounds to salesly_coach;

create policy "coach reads the current user's rounds" on public.practice_rounds
for select to salesly_coach
using (user_id = nullif((select current_setting('app.user_id', true)), '')::uuid);

create policy "coach completes the current user's rounds" on public.practice_rounds
for update to salesly_coach
using (user_id = nullif((select current_setting('app.user_id', true)), '')::uuid)
with check (user_id = nullif((select current_setting('app.user_id', true)), '')::uuid);

-- Re-rolls: a client cannot choose a seed, but it could start rounds in a loop and play only an
-- easy one. So a user has at most one open round (starting a new one abandons the previous one,
-- which history shows as abandoned) and may start at most ROUND_STARTS_PER_DAY (20) rounds in any
-- rolling 24 hours. Starting a round also closes open rounds whose remaining moments were all
-- archived, so those read as complete rather than abandoned.

alter table public.practice_rounds add column abandoned_at timestamptz;

-- Rows from before this rule: keep each user's newest open round, abandon the rest.
update public.practice_rounds r set abandoned_at = now()
where r.completed_at is null
  and r.id <> (
    select newest.id from public.practice_rounds newest
    where newest.user_id = r.user_id and newest.completed_at is null
    order by newest.created_at desc, newest.id desc
    limit 1
  );

create unique index practice_rounds_one_open_per_user
on public.practice_rounds (user_id) where completed_at is null and abandoned_at is null;

create or replace function public.settle_round(p_round_id uuid)
returns void
language sql
volatile
security invoker
set search_path = ''
as $$
  update public.practice_rounds r set completed_at = now()
  where r.id = p_round_id and r.completed_at is null and r.abandoned_at is null
    and not exists (
      select 1 from unnest(r.scenario_ids) as moment(id)
      join public.scenarios s on s.id = moment.id and s.archived_at is null
      where not exists (
        select 1 from public.attempts a
        where a.round_id = r.id and a.scenario_id = moment.id and a.status = 'evaluated'
      )
    );
$$;

-- Security definer: users cannot update rounds, but starting one must close and abandon their
-- older ones. It only ever touches rows of new.user_id, which users cannot set (no column grant;
-- it defaults to auth.uid() and the insert policy checks it). Callable only as a trigger.
create or replace function public.practice_rounds_draw()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  round_starts_per_day constant integer := 20;
begin
  if (
    select count(*) from public.practice_rounds
    where user_id = new.user_id and created_at > now() - interval '24 hours'
  ) >= round_starts_per_day then
    raise exception 'daily round limit reached' using errcode = '53400';
  end if;

  perform public.settle_round(r.id)
  from public.practice_rounds r
  where r.user_id = new.user_id and r.completed_at is null and r.abandoned_at is null;

  update public.practice_rounds set abandoned_at = now()
  where user_id = new.user_id and completed_at is null and abandoned_at is null;

  if new.seed is null then
    new.seed := floor(random() * 9007199254740991)::bigint;
  end if;
  if new.scenario_ids is null then
    new.scenario_ids := public.pick_round_scenarios(new.seed, new.size);
  end if;
  return new;
end;
$$;

revoke execute on function public.practice_rounds_draw() from public, anon, authenticated;

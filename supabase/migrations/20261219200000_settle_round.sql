-- One implementation of round completion, called by the coach after each evaluation: a round is
-- complete once every moment whose scenario is still active has an evaluated attempt in it. A
-- moment archived after the round started is retired and skipped, so a round never waits on a
-- scenario practice no longer offers. Security invoker: the coach's own grants and policies apply.
-- The generated scenario migrations settle every open round with the same rule after archiving.
create function public.settle_round(p_round_id uuid)
returns void
language sql
volatile
security invoker
set search_path = ''
as $$
  update public.practice_rounds r set completed_at = now()
  where r.id = p_round_id and r.completed_at is null
    and not exists (
      select 1 from unnest(r.scenario_ids) as moment(id)
      join public.scenarios s on s.id = moment.id and s.archived_at is null
      where not exists (
        select 1 from public.attempts a
        where a.round_id = r.id and a.scenario_id = moment.id and a.status = 'evaluated'
      )
    );
$$;

revoke execute on function public.settle_round(uuid) from public, anon, authenticated;
grant execute on function public.settle_round(uuid) to salesly_coach;

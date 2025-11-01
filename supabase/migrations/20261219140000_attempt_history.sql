-- The history list in one cheap read: each attempt's score and criterion levels (not the full
-- criteria JSON), plus the facts that need the whole chain rather than one page: whether it is
-- the user's first attempt on the scenario, and the previous score to compare against.
-- security_invoker keeps the attempts and evaluations policies in force for the caller.
create view public.attempt_history with (security_invoker = true) as
select
  a.id,
  a.user_id,
  a.scenario_id,
  a.parent_attempt_id,
  a.created_at,
  a.mode,
  a.status,
  e.score,
  coalesce(jsonb_path_query_array(e.criteria, '$[*].level'), '[]'::jsonb) as levels,
  row_number() over (
    partition by a.user_id, a.scenario_id order by a.created_at, a.id
  ) = 1 as is_first,
  (
    select pe.score
    from public.attempts pa
    join public.evaluations pe on pe.attempt_id = pa.id
    where pa.user_id = a.user_id
      and pa.scenario_id = a.scenario_id
      and (pa.created_at, pa.id) < (a.created_at, a.id)
    order by pa.created_at desc, pa.id desc
    limit 1
  ) as previous_score
from public.attempts a
left join public.evaluations e on e.attempt_id = a.id;

revoke all on public.attempt_history from anon, authenticated, public;
grant select on public.attempt_history to authenticated;

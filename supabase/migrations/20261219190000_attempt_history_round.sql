-- History marks attempts made inside a random round, so "Round in progress" can be matched to its
-- rows. The view is unchanged otherwise; the new column is appended, so its grants carry over.
create or replace view public.attempt_history with (security_invoker = true) as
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
  ) as previous_score,
  a.round_id
from public.attempts a
left join public.evaluations e on e.attempt_id = a.id;

-- security_invoker makes the view apply the caller's RLS, so users only see their own progress.
create view public.skill_progress with (security_invoker = true) as
select
  a.user_id,
  s.kind,
  s.skill,
  count(*)::integer as attempts,
  round(avg(e.score), 1) as average_score,
  (array_agg(e.score order by a.created_at desc))[1] as last_score,
  max(a.created_at) as last_attempted_at
from public.attempts a
join public.evaluations e on e.attempt_id = a.id
join public.scenarios s on s.id = a.scenario_id
group by a.user_id, s.kind, s.skill;

grant select on public.skill_progress to authenticated;

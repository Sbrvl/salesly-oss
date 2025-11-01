-- Progress per call stage and skill (D21): the kind column means nothing once every active
-- scenario is a tech sales call. Attempts on retired scenarios have no call stage; they keep their
-- own rows, with a null stage, so past progress stays visible.
drop view public.skill_progress;

create view public.skill_progress with (security_invoker = true) as
select
  a.user_id,
  s.call_stage,
  s.skill,
  count(*)::integer as attempts,
  round(avg(e.score), 1) as average_score,
  (array_agg(e.score order by a.created_at desc))[1] as last_score,
  max(a.created_at) as last_attempted_at
from public.attempts a
join public.evaluations e on e.attempt_id = a.id
join public.scenarios s on s.id = a.scenario_id
group by a.user_id, s.call_stage, s.skill;

grant select on public.skill_progress to authenticated;

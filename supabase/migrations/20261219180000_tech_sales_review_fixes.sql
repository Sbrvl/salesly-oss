-- Review fixes for D21 (PR 21): bounded profile text, rendered reference answers, one live
-- attempt per round moment, and rounds drawn only on the server.

-- Profile text: bound the stored value, not its trimmed form, so padding cannot carry a long value
-- into every prompt. Existing product values only lose surrounding spaces, which the old checks
-- already excluded from their length.
update public.profiles set product_name = btrim(product_name) where product_name <> btrim(product_name);
update public.profiles set product_summary = btrim(product_summary) where product_summary <> btrim(product_summary);

alter table public.profiles
  drop constraint profiles_product_name_check,
  drop constraint profiles_product_summary_check,
  add constraint profiles_product_name_check check (
    char_length(product_name) between 2 and 60
    and product_name = btrim(product_name)
    and product_name !~ '[{}[:cntrl:]]'
  ),
  add constraint profiles_product_summary_check check (
    char_length(product_summary) between 10 and 200
    and product_summary = btrim(product_summary)
    and product_summary !~ '[{}[:cntrl:]]'
  ),
  -- The role reaches the prompt too. not valid: older rows (up to 120 characters) may break it;
  -- every new write must hold it. Validate once the hosted data is cleaned up.
  add constraint profiles_role_title_shape check (
    role_title is null or (
      char_length(role_title) between 2 and 60
      and role_title = btrim(role_title)
      and role_title !~ '[[:cntrl:]]'
    )
  ) not valid;

-- The example answer is shown rendered with the caller's own product, through the one shared
-- implementation, so no client can forget to fill the placeholders.
create or replace function public.get_reference_answer(p_scenario_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select public.render_scenario_text(s.reference_answer, p.product_name, p.product_summary)
  from public.scenarios s
  left join public.profiles p on p.id = auth.uid()
  where s.id = p_scenario_id
    and exists (
      select 1 from public.attempts a
      where a.scenario_id = s.id and a.user_id = auth.uid() and a.status = 'evaluated'
    );
$$;

-- One live attempt per round moment: a pending attempt holds the moment too, so two concurrent
-- answers cannot both reach the model. A failed attempt frees it. The coach maps the violation
-- to 409 before any model call.
drop index public.attempts_one_evaluated_per_round_scenario;
create unique index attempts_one_live_per_round_scenario
on public.attempts (round_id, scenario_id) where round_id is not null and status <> 'failed';

-- Rounds are drawn on the server only. Users may insert just the size; this trigger draws the
-- seed and the scenarios, so a client cannot grind seeds for an easy round. Previewing a seed
-- with pick_round_scenarios stays possible and is harmless: no user can insert a seed. Only a
-- privileged role (tests, support) can insert explicit values.
create function public.practice_rounds_draw()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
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

create trigger practice_rounds_draw
before insert on public.practice_rounds
for each row execute function public.practice_rounds_draw();

revoke insert on public.practice_rounds from authenticated;
grant insert (size) on public.practice_rounds to authenticated;

drop policy "users start their own rounds" on public.practice_rounds;
create policy "users start their own rounds" on public.practice_rounds
for insert to authenticated
with check (user_id = (select auth.uid()));

create or replace function public.start_round(size integer default 5)
returns public.practice_rounds
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  v_round public.practice_rounds;
begin
  insert into public.practice_rounds (size) values (start_round.size) returning * into v_round;
  return v_round;
end;
$$;

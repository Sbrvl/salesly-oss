-- D21: Salesly practises the moments of a tech sales phone call, and every scenario adapts to the
-- learner's own product. Old scenarios are archived by the next (generated) migration, not deleted.

alter table public.scenarios
  add column call_stage text check (call_stage in ('opener', 'gatekeeper', 'discovery', 'technical', 'objection', 'pricing', 'procurement', 'closing')),
  add column product_area text check (product_area in ('saas', 'ai', 'data', 'security', 'devtools', 'cloud')),
  -- Who is on the other end of the call, e.g. "VP of Engineering at a 300-person fintech".
  add column buyer_persona text check (char_length(buyer_persona) between 1 and 200),
  -- Null while practice offers the scenario; attempts on archived scenarios stay readable.
  add column archived_at timestamptz;

-- Personalisation is mandatory: the coach refuses attempts until product_area, role_title,
-- product_name and product_summary are set. Braces and control characters are refused so a
-- product can never add a placeholder or break out of a prompt line.
alter table public.profiles
  add column product_area text check (product_area in ('saas', 'ai', 'data', 'security', 'devtools', 'cloud')),
  add column product_name text check (
    char_length(btrim(product_name)) between 2 and 60 and product_name !~ '[{}[:cntrl:]]'
  ),
  add column product_summary text check (
    char_length(btrim(product_summary)) between 10 and 200 and product_summary !~ '[{}[:cntrl:]]'
  );

grant update (product_area, product_name, product_summary) on public.profiles to authenticated;
grant select (product_area, product_name, product_summary) on public.profiles to salesly_coach;
grant select (call_stage, product_area, buyer_persona, archived_at) on public.scenarios to authenticated;

-- The one implementation of scenario personalisation; the web and the coach both call it.
-- {product_summary} is filled first, and both values lose braces and control characters, so a
-- filled value can never introduce a placeholder. Any other {x} is left verbatim (and the
-- scenarios CHECK added after the seed forbids one).
create function public.render_scenario_text(template text, product_name text, product_summary text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select replace(
    replace(
      template,
      '{product_summary}',
      coalesce(nullif(btrim(regexp_replace(product_summary, '[{}[:cntrl:]]', '', 'g')), ''), 'what we sell')
    ),
    '{product}',
    coalesce(nullif(btrim(regexp_replace(product_name, '[{}[:cntrl:]]', '', 'g')), ''), 'our product')
  );
$$;

revoke execute on function public.render_scenario_text(text, text, text) from public, anon;
grant execute on function public.render_scenario_text(text, text, text) to authenticated, salesly_coach;

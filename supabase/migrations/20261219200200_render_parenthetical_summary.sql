-- Situations read "{product} ({product_summary})". A summary written as a sentence ends with a
-- full stop, which would render as "Northwind (Pipeline CRM for agencies.)". Inside the
-- parentheses the trailing full stops and spaces are dropped; elsewhere the summary is unchanged.
create or replace function public.render_scenario_text(template text, product_name text, product_summary text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  with clean as (
    select
      coalesce(nullif(btrim(regexp_replace(product_name, '[{}[:cntrl:]]', '', 'g')), ''), 'our product') as name,
      coalesce(nullif(btrim(regexp_replace(product_summary, '[{}[:cntrl:]]', '', 'g')), ''), 'what we sell') as summary
  )
  select replace(
    replace(
      replace(
        template,
        '({product_summary})',
        '(' || coalesce(nullif(regexp_replace(clean.summary, '[.[:space:]]+$', ''), ''), 'what we sell') || ')'
      ),
      '{product_summary}',
      clean.summary
    ),
    '{product}',
    clean.name
  )
  from clean;
$$;

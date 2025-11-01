-- Runs after the generated seed has archived every pre-pivot scenario (D21).

alter table public.scenarios
  -- The interview kind survives only on archived rows; nothing new may use it.
  add constraint scenarios_active_are_sales check (kind = 'sales' or archived_at is not null),
  add constraint scenarios_active_are_tagged check (
    archived_at is not null
    or (call_stage is not null and product_area is not null and buyer_persona is not null)
  ),
  -- render_scenario_text fills exactly two placeholders; any other brace is a typo.
  add constraint scenarios_known_placeholders check (
    regexp_replace(situation, '\{product(_summary)?\}', '', 'g') !~ '[{}]'
    and regexp_replace(prompt, '\{product(_summary)?\}', '', 'g') !~ '[{}]'
    and regexp_replace(reference_answer, '\{product(_summary)?\}', '', 'g') !~ '[{}]'
  );

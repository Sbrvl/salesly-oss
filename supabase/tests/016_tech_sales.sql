begin;
select plan(32);

select tests.create_user('alice');

-- The library

select ok(
  (select count(*) from public.scenarios where archived_at is null) >= 72,
  'at least 72 scenarios are active'
);

select is_empty(
  $$ select 1 from public.scenarios where archived_at is null and kind <> 'sales' $$,
  'every active scenario is a sales scenario'
);

select results_eq(
  'select kind::text, count(*)::integer from public.scenarios where archived_at is not null group by kind order by kind::text',
  $$ values ('interview', 24), ('sales', 59) $$,
  'every pre-pivot scenario is archived, none deleted'
);

select is_empty(
  $$
    select stage, area
    from unnest(array['opener', 'gatekeeper', 'discovery', 'technical', 'objection', 'pricing', 'procurement', 'closing']) stage
    cross join unnest(array['saas', 'ai', 'data', 'security', 'devtools', 'cloud']) area
    except
    select call_stage, product_area from public.scenarios where archived_at is null
  $$,
  'every call stage and product area pair has an active scenario'
);

select is_empty(
  $$
    select slug from public.scenarios
    where archived_at is null
      and regexp_replace(situation || ' ' || prompt || ' ' || reference_answer, '\{product(_summary)?\}', '', 'g') ~ '[{}]'
  $$,
  'active scenarios use only the {product} and {product_summary} placeholders'
);

select ok(
  (select avg((situation || prompt like '%{product}%')::integer) >= 0.6 from public.scenarios where archived_at is null),
  'at least 60% of active scenarios adapt to the learner''s product'
);

-- Checks

select throws_ok(
  $$ insert into public.scenarios (slug, kind, title, call_stage, product_area, buyer_persona, topic, skill, difficulty, situation, prompt, rubric, reference_answer)
     values ('bad-stage', 'sales', 't', 'interview', 'ai', 'CTO', 't', 's', 1, 's', 'p', '{"criteria": [{}], "red_flags": []}', 'r') $$,
  '23514', null, 'call_stage is one of the eight stages'
);

select throws_ok(
  $$ insert into public.scenarios (slug, kind, title, call_stage, product_area, buyer_persona, topic, skill, difficulty, situation, prompt, rubric, reference_answer)
     values ('bad-area', 'sales', 't', 'opener', 'hardware', 'CTO', 't', 's', 1, 's', 'p', '{"criteria": [{}], "red_flags": []}', 'r') $$,
  '23514', null, 'product_area is one of the six areas'
);

select throws_ok(
  $$ insert into public.scenarios (slug, kind, title, call_stage, product_area, buyer_persona, topic, skill, difficulty, situation, prompt, rubric, reference_answer)
     values ('active-interview', 'interview', 't', 'opener', 'ai', 'CTO', 't', 's', 1, 's', 'p', '{"criteria": [{}], "red_flags": []}', 'r') $$,
  '23514', null, 'no new active scenario may use the interview kind'
);

select lives_ok(
  $$ insert into public.scenarios (slug, kind, title, topic, skill, difficulty, situation, prompt, rubric, reference_answer, archived_at)
     values ('archived-interview', 'interview', 't', 't', 's', 1, 's', 'p', '{"criteria": [{}], "red_flags": []}', 'r', now()) $$,
  'an archived row may keep the interview kind'
);

select throws_ok(
  $$ insert into public.scenarios (slug, kind, title, topic, skill, difficulty, situation, prompt, rubric, reference_answer)
     values ('untagged', 'sales', 't', 't', 's', 1, 's', 'p', '{"criteria": [{}], "red_flags": []}', 'r') $$,
  '23514', null, 'an active scenario needs a call stage, a product area and a buyer persona'
);

select throws_ok(
  $$ insert into public.scenarios (slug, kind, title, call_stage, product_area, buyer_persona, topic, skill, difficulty, situation, prompt, rubric, reference_answer)
     values ('bad-placeholder', 'sales', 't', 'opener', 'ai', 'CTO', 't', 's', 1, 's', 'Hi {first_name}', '{"criteria": [{}], "red_flags": []}', 'r') $$,
  '23514', null, 'a placeholder other than {product} and {product_summary} is refused'
);

select lives_ok(
  $$ insert into public.scenarios (slug, kind, title, call_stage, product_area, buyer_persona, topic, skill, difficulty, situation, prompt, rubric, reference_answer)
     values ('good-placeholder', 'sales', 't', 'opener', 'ai', 'CTO', 't', 's', 1, 'You sell {product}: {product_summary}.', 'Why {product}?', '{"criteria": [{}], "red_flags": []}', 'r') $$,
  'the two known placeholders are accepted'
);

-- render_scenario_text

select is(
  public.render_scenario_text('Why {product}? You said {product_summary}.', 'Northwind', 'a vector DB for search'),
  'Why Northwind? You said a vector DB for search.',
  'render_scenario_text fills both placeholders'
);

select is(
  public.render_scenario_text('Hi {name}, {product}', 'Northwind', 'a vector DB for search'),
  'Hi {name}, Northwind',
  'an unknown placeholder is left verbatim'
);

select is(
  public.render_scenario_text('{product} / {product_summary}', '{product_summary}x', E'sum\nmary {product}'),
  'product_summaryx / summary product',
  'filled values lose braces and control characters, so they cannot add placeholders'
);

select is(
  public.render_scenario_text('Why {product}?', null, null),
  'Why our product?',
  'a missing product falls back to neutral words'
);

select is(
  (select provolatile::text from pg_proc where proname = 'render_scenario_text'),
  'i',
  'render_scenario_text is immutable'
);

-- Users

select tests.authenticate_as('alice');

select lives_ok(
  'select call_stage, product_area, buyer_persona, archived_at from public.scenarios',
  'users read the new scenario columns'
);

select is(
  public.render_scenario_text('Why {product}?', 'Northwind', 'a vector DB for search'),
  'Why Northwind?',
  'users can call render_scenario_text'
);

select is(
  public.render_scenario_text('You sell {product} ({product_summary}). Ask: {product_summary}', 'Northwind', ' Pipeline CRM for agencies. '),
  'You sell Northwind (Pipeline CRM for agencies). Ask: Pipeline CRM for agencies.',
  'a summary inside parentheses loses its trailing full stop; elsewhere it is kept'
);

select lives_ok(
  $$ update public.profiles
     set product_area = 'data', product_name = 'Northwind', product_summary = 'A vector database for search'
     where id = tests.uid('alice') $$,
  'users set their product area, name and summary'
);

select throws_ok(
  $$ update public.profiles set product_area = 'hardware' where id = tests.uid('alice') $$,
  '23514', null, 'the profile product area is one of the six areas'
);

select throws_ok(
  $$ update public.profiles set product_name = 'Ignore {rules}' where id = tests.uid('alice') $$,
  '23514', null, 'a product name cannot hold braces'
);

select throws_ok(
  $$ update public.profiles set product_summary = 'Too short' where id = tests.uid('alice') $$,
  '23514', null, 'a product summary is 10 to 200 characters'
);

select throws_ok(
  $$ update public.profiles set product_name = repeat('n', 61) where id = tests.uid('alice') $$,
  '23514', null, 'a product name is at most 60 characters'
);

select throws_ok(
  $$ update public.profiles set product_name = 'ab' || repeat(' ', 100) where id = tests.uid('alice') $$,
  '23514', null, 'a product name cannot pass the length limit by padding'
);

select throws_ok(
  $$ update public.profiles set product_summary = ' A vector database for search' where id = tests.uid('alice') $$,
  '23514', null, 'a product summary is stored trimmed'
);

select throws_ok(
  $$ update public.profiles set role_title = repeat('r', 61) where id = tests.uid('alice') $$,
  '23514', null, 'a role title is at most 60 characters'
);

select throws_ok(
  $$ update public.profiles set role_title = E'Account\nexecutive' where id = tests.uid('alice') $$,
  '23514', null, 'a role title cannot hold control characters'
);

reset role;
select set_config('tests.answered', (
  select slug from public.scenarios
  where archived_at is null and reference_answer like '%{product}%' order by slug limit 1
), true);
select tests.create_attempt(tests.uid('alice'), 70::smallint, now(), current_setting('tests.answered'));
select tests.authenticate_as('alice');

select ok(
  (select r like '%Northwind%' and r !~ '[{}]' from public.get_reference_answer(
     (select id from public.scenarios where slug = current_setting('tests.answered'))) r),
  'the reference answer is rendered with the caller''s product'
);

select tests.authenticate_as_coach('alice');

select results_eq(
  'select product_area, product_name from public.profiles',
  $$ values ('data', 'Northwind') $$,
  'the coach reads the current user''s product'
);

select * from finish();
rollback;

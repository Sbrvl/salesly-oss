begin;
select plan(10);

select tests.create_user('alice');
select tests.authenticate_as('alice');

select results_eq(
  'select kind::text, count(*)::integer from public.scenarios where archived_at is not null group by kind order by kind::text',
  $$ values ('interview', 24), ('sales', 59) $$,
  'signed-in users read the archived pre-pivot scenarios'
);

select throws_ok(
  $$ insert into public.scenarios (slug, kind, title, topic, skill, difficulty, situation, prompt, rubric, reference_answer)
     values ('forged', 'sales', 't', 't', 's', 1, 's', 'p', '{"criteria": [{}], "red_flags": []}', 'r') $$,
  '42501',
  null,
  'users cannot insert scenarios'
);

select throws_ok(
  'select reference_answer from public.scenarios',
  '42501',
  null,
  'users cannot read reference answers before answering'
);

select throws_ok(
  'select embedding from public.scenarios',
  '42501',
  null,
  'users cannot read scenario embeddings'
);

select throws_ok(
  $$ update public.scenarios set title = 'Changed' $$,
  '42501',
  null,
  'users cannot update scenarios'
);

select throws_ok(
  $$ delete from public.scenarios $$,
  '42501',
  null,
  'users cannot delete scenarios'
);

select tests.authenticate_as_anon();

select throws_ok(
  'select * from public.scenarios',
  '42501',
  null,
  'anon cannot read scenarios'
);

reset role;

select throws_ok(
  $$ insert into public.scenarios (slug, kind, title, topic, skill, difficulty, situation, prompt, rubric, reference_answer)
     values ('no-criteria', 'sales', 't', 't', 's', 1, 's', 'p', '{"criteria": [], "red_flags": []}', 'r') $$,
  '23514',
  null,
  'a rubric must have a non-empty criteria array'
);

select throws_ok(
  $$ insert into public.scenarios (slug, kind, title, topic, skill, difficulty, situation, prompt, rubric, reference_answer)
     values ('no-red-flags', 'sales', 't', 't', 's', 1, 's', 'p', '{"criteria": [{}]}', 'r') $$,
  '23514',
  null,
  'a rubric must have a red flags array'
);

select throws_ok(
  $$ insert into public.scenarios (slug, kind, title, topic, skill, difficulty, situation, prompt, rubric, reference_answer)
     values ('scalar-rubric', 'sales', 't', 't', 's', 1, 's', 'p', '5', 'r') $$,
  '23514',
  null,
  'a rubric cannot be a scalar'
);

select * from finish();
rollback;

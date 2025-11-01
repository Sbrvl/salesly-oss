begin;
select plan(6);

select tests.create_user('alice');
select tests.authenticate_as('alice');

select results_eq(
  'select kind::text, count(*)::integer from public.scenarios group by kind order by kind::text',
  $$ values ('interview', 24), ('sales', 59) $$,
  'signed-in users read every seeded scenario'
);

select throws_ok(
  $$ insert into public.scenarios (slug, kind, title, topic, skill, difficulty, situation, prompt, rubric, reference_answer)
     values ('forged', 'sales', 't', 't', 's', 1, 's', 'p', '{"criteria": [{}], "red_flags": []}', 'r') $$,
  '42501',
  null,
  'users cannot insert scenarios'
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
  'a rubric must have criteria and red flags arrays'
);

select * from finish();
rollback;

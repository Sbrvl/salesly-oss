begin;
select plan(5);

select tests.create_user('alice');
select tests.create_user('bob');
select set_config(
  'tests.scenario',
  (select id from public.scenarios where slug = 'interview-tell-me-about-yourself')::text,
  true
);
select set_config(
  'tests.reference_answer',
  (select reference_answer from public.scenarios where slug = 'interview-tell-me-about-yourself'),
  true
);
select tests.create_attempt(tests.uid('alice'));

select tests.authenticate_as('alice');

select is(
  public.get_reference_answer(current_setting('tests.scenario')::uuid),
  null,
  'no reference answer before an evaluated attempt, even with a pending one'
);

reset role;
select tests.create_attempt(tests.uid('alice'), 70::smallint);
select tests.authenticate_as('alice');

select is(
  public.get_reference_answer(current_setting('tests.scenario')::uuid),
  current_setting('tests.reference_answer'),
  'the reference answer is shown after an evaluated attempt'
);

select is(
  public.get_reference_answer((select id from public.scenarios where slug = 'interview-greatest-strength')),
  null,
  'an evaluated attempt unlocks only its own scenario'
);

select tests.authenticate_as('bob');

select is(
  public.get_reference_answer(current_setting('tests.scenario')::uuid),
  null,
  'another user''s attempt does not unlock the answer'
);

select tests.authenticate_as_anon();

select throws_ok(
  $$ select public.get_reference_answer(gen_random_uuid()) $$,
  '42501',
  null,
  'anon cannot call get_reference_answer'
);

select * from finish();
rollback;

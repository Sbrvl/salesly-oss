begin;
select plan(2);

select tests.create_user('alice');
select tests.create_user('bob');
select tests.create_attempt(tests.uid('alice'), 60::smallint, now() - interval '1 day');
select tests.create_attempt(tests.uid('alice'), 80::smallint, now());
select tests.create_attempt(tests.uid('alice'));
select tests.create_attempt(tests.uid('bob'), 30::smallint);

select tests.authenticate_as('alice');

select results_eq(
  'select user_id, kind::text, skill, attempts, average_score, last_score from public.skill_progress',
  $$ values (tests.uid('alice'), 'interview', 'Communication', 2, 70.0::numeric, 80::smallint) $$,
  'a user sees only their own progress, counting evaluated attempts'
);

select tests.authenticate_as_anon();

select throws_ok(
  'select * from public.skill_progress',
  '42501',
  null,
  'anon cannot read progress'
);

select * from finish();
rollback;

begin;
select plan(2);

select tests.create_user('alice');
select tests.create_user('bob');
select tests.create_attempt(tests.uid('alice'), 60::smallint, now() - interval '1 day', 'objection-cloud-bad-vendor-experience');
select tests.create_attempt(tests.uid('alice'), 80::smallint, now(), 'objection-cloud-bad-vendor-experience');
select tests.create_attempt(tests.uid('alice'), null, now(), 'objection-cloud-bad-vendor-experience');
-- A retired scenario keeps its own row, with no call stage.
select tests.create_attempt(tests.uid('alice'), 50::smallint);
select tests.create_attempt(tests.uid('bob'), 30::smallint, now(), 'objection-cloud-bad-vendor-experience');

select tests.authenticate_as('alice');

select results_eq(
  'select user_id, call_stage, skill, attempts, average_score, last_score from public.skill_progress',
  $$ values
    (tests.uid('alice'), 'objection', 'Handling objections', 2, 70.0::numeric, 80::smallint),
    (tests.uid('alice'), null, 'Communication', 1, 50.0::numeric, 50::smallint) $$,
  'a user sees only their own progress per call stage and skill, counting evaluated attempts'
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

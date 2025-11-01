begin;
select plan(6);

select tests.create_user('alice');
select tests.create_user('bob');
select set_config('tests.alice_attempt', tests.create_attempt(tests.uid('alice'), 70::smallint)::text, true);
select tests.create_attempt(tests.uid('bob'), 50::smallint);

select tests.authenticate_as('alice');

select results_eq(
  'select attempt_id, score from public.evaluations',
  $$ values (current_setting('tests.alice_attempt')::uuid, 70::smallint) $$,
  'a user reads only evaluations of their own attempts'
);

select throws_ok(
  'select trace_id, cost_usd, input_tokens, output_tokens, latency_ms from public.evaluations',
  '42501',
  null,
  'users cannot read grading telemetry'
);

select throws_ok(
  $$ insert into public.evaluations (attempt_id, score, criteria, red_flags, follow_ups, summary, model, prompt_version, rubric_version)
     values (current_setting('tests.alice_attempt')::uuid, 100, '[]', '[]', '[]', 'Perfect.', 'forged', 'v1', 1) $$,
  '42501',
  null,
  'a user cannot write a score'
);

select throws_ok(
  $$ update public.evaluations set score = 100 $$,
  '42501',
  null,
  'a user cannot change a score'
);

select throws_ok(
  $$ delete from public.evaluations $$,
  '42501',
  null,
  'a user cannot delete an evaluation'
);

select tests.authenticate_as_anon();

select throws_ok(
  'select * from public.evaluations',
  '42501',
  null,
  'anon cannot read evaluations'
);

select * from finish();
rollback;

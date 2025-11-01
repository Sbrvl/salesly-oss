begin;
select plan(7);

select tests.create_user('alice');
select tests.create_user('bob');
select set_config('tests.first', tests.create_attempt(tests.uid('alice'), 40::smallint, now() - interval '3 days')::text, true);
select tests.create_attempt(tests.uid('alice'), null, now() - interval '2 days');
select set_config('tests.latest', tests.create_attempt(tests.uid('alice'), 70::smallint, now() - interval '1 day')::text, true);
select tests.create_attempt(tests.uid('bob'), 55::smallint, now() - interval '4 days');
update public.evaluations
set criteria = '[{"id": "a", "level": 2, "rationale": "long text"}, {"id": "b", "level": 0}]'
where attempt_id = current_setting('tests.latest')::uuid;

select tests.authenticate_as('alice');

select results_eq(
  'select count(*)::int from public.attempt_history',
  $$ values (3) $$,
  'a user reads only their own attempt history'
);

select results_eq(
  $$ select levels from public.attempt_history where id = current_setting('tests.latest')::uuid $$,
  $$ values ('[2, 0]'::jsonb) $$,
  'levels are only the criterion levels, not their rationale'
);

select results_eq(
  $$ select is_first, previous_score from public.attempt_history
     where created_at > now() - interval '36 hours' $$,
  $$ values (false, 40::smallint) $$,
  'first try and the previous score come from the whole chain, even when a page leaves it out'
);

select results_eq(
  $$ select is_first, previous_score from public.attempt_history
     where id = current_setting('tests.first')::uuid $$,
  $$ values (true, null::smallint) $$,
  'the oldest attempt on a scenario is the first try'
);

select tests.authenticate_as_anon();

select throws_ok(
  'select * from public.attempt_history',
  '42501',
  null,
  'anon cannot read attempt history'
);

reset role;

select has_column('public', 'attempt_history', 'round_id', 'history can tell round attempts apart');

select is(
  (select reloptions from pg_class where oid = 'public.attempt_history'::regclass),
  array['security_invoker=true'],
  'the view runs with the caller''s row level security'
);

select * from finish();
rollback;

begin;
select plan(9);

select tests.create_user('alice');
select tests.create_user('bob');
select set_config('tests.alice_attempt', tests.create_attempt(tests.uid('alice'), 70::smallint)::text, true);
select tests.create_attempt(tests.uid('bob'), 50::smallint);

select tests.authenticate_as('alice');

select results_eq(
  'select user_id from public.attempts',
  $$ values (tests.uid('alice')) $$,
  'a user reads only their own attempts'
);

select throws_ok(
  $$ insert into public.attempts (user_id, scenario_id, mode, prompt, answer)
     select tests.uid('alice'), id, 'text', prompt, 'My answer' from public.scenarios limit 1 $$,
  '42501',
  null,
  'a user cannot insert an attempt, even their own'
);

select throws_ok(
  $$ update public.attempts set status = 'evaluated' $$,
  '42501',
  null,
  'a user cannot update an attempt'
);

select throws_ok(
  $$ delete from public.attempts $$,
  '42501',
  null,
  'a user cannot delete an attempt'
);

select tests.authenticate_as_anon();

select throws_ok(
  'select * from public.attempts',
  '42501',
  null,
  'anon cannot read attempts'
);

reset role;

select lives_ok(
  $$ insert into public.attempts (user_id, scenario_id, parent_attempt_id, mode, prompt, answer)
     select tests.uid('alice'), scenario_id, id, 'text', 'A follow-up question?', 'A retry.'
     from public.attempts where id = current_setting('tests.alice_attempt')::uuid $$,
  'a retry can point at an earlier attempt by the same user'
);

select throws_ok(
  $$ insert into public.attempts (user_id, scenario_id, parent_attempt_id, mode, prompt, answer)
     select tests.uid('bob'), scenario_id, id, 'text', 'A follow-up question?', 'A retry.'
     from public.attempts where id = current_setting('tests.alice_attempt')::uuid $$,
  '23503',
  null,
  'a retry chain cannot cross to another user'
);

select throws_ok(
  $$ insert into public.attempts (user_id, scenario_id, parent_attempt_id, mode, prompt, answer)
     select tests.uid('alice'), s.id, current_setting('tests.alice_attempt')::uuid, 'text', 'A follow-up question?', 'A retry.'
     from public.scenarios s where s.slug = 'interview-greatest-strength' $$,
  '23503',
  null,
  'a retry chain cannot cross to another scenario'
);

select throws_ok(
  $$ insert into public.attempts (user_id, scenario_id, mode, prompt, answer)
     select tests.uid('alice'), id, 'text', prompt, repeat('a', 6001) from public.scenarios limit 1 $$,
  '23514',
  null,
  'answers are capped at 6000 characters'
);

select * from finish();
rollback;

begin;
select plan(10);

select tests.create_user('alice');
select tests.create_user('bob');
select set_config('tests.alice_attempt', tests.create_attempt(tests.uid('alice'), 70::smallint)::text, true);
select set_config('tests.bob_attempt', tests.create_attempt(tests.uid('bob'), 50::smallint)::text, true);
insert into public.evaluation_feedback (attempt_id, user_id, agrees)
values (current_setting('tests.bob_attempt')::uuid, tests.uid('bob'), true);

select tests.authenticate_as('alice');

select lives_ok(
  $$ insert into public.evaluation_feedback (attempt_id, agrees, note)
     values (current_setting('tests.alice_attempt')::uuid, false, 'The score ignores my second point.') $$,
  'a user gives feedback on an evaluation of their own attempt'
);

select results_eq(
  'select attempt_id, user_id from public.evaluation_feedback',
  $$ values (current_setting('tests.alice_attempt')::uuid, tests.uid('alice')) $$,
  'feedback is owned by the user who gave it, and others'' feedback is hidden'
);

select throws_ok(
  $$ insert into public.evaluation_feedback (attempt_id, agrees)
     values (current_setting('tests.bob_attempt')::uuid, false) $$,
  '42501',
  null,
  'a user cannot give feedback on someone else''s evaluation'
);

select throws_ok(
  $$ insert into public.evaluation_feedback (attempt_id, user_id, agrees)
     values (current_setting('tests.alice_attempt')::uuid, tests.uid('bob'), false) $$,
  '42501',
  null,
  'a user cannot set who the feedback belongs to'
);

select lives_ok(
  $$ update public.evaluation_feedback set agrees = true, note = null where attempt_id = current_setting('tests.alice_attempt')::uuid $$,
  'a user changes their own feedback'
);

select results_eq(
  $$ with updated as (update public.evaluation_feedback set agrees = false where attempt_id = current_setting('tests.bob_attempt')::uuid returning 1)
     select count(*)::integer from updated $$,
  $$ values (0) $$,
  'a user cannot change someone else''s feedback'
);

select throws_ok(
  $$ update public.evaluation_feedback set user_id = tests.uid('bob') $$,
  '42501',
  null,
  'a user cannot reassign feedback'
);

select throws_ok(
  $$ delete from public.evaluation_feedback $$,
  '42501',
  null,
  'a user cannot delete feedback'
);

select tests.authenticate_as_anon();

select throws_ok(
  'select * from public.evaluation_feedback',
  '42501',
  null,
  'anon cannot read feedback'
);

reset role;

select is(
  (select agrees from public.evaluation_feedback where attempt_id = current_setting('tests.bob_attempt')::uuid),
  true,
  'the other user''s feedback is unchanged'
);

select * from finish();
rollback;

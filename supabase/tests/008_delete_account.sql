begin;
select plan(8);

select tests.create_user('alice');
select tests.create_user('bob');
select set_config('tests.alice_attempt', tests.create_attempt(tests.uid('alice'), 70::smallint)::text, true);
select tests.create_attempt(tests.uid('bob'), 50::smallint);
insert into public.evaluation_feedback (attempt_id, user_id, agrees)
values (current_setting('tests.alice_attempt')::uuid, tests.uid('alice'), false);

select tests.authenticate_as_anon();

select throws_ok(
  'select public.delete_my_account()',
  '42501',
  null,
  'anon cannot execute delete_my_account'
);

select tests.authenticate_as('alice');

select lives_ok('select public.delete_my_account()', 'a user deletes their own account');

reset role;

select is((select count(*)::integer from auth.users where id = tests.uid('alice')), 0, 'the auth user is gone');
select is((select count(*)::integer from public.profiles where id = tests.uid('alice')), 0, 'the profile is gone');
select is((select count(*)::integer from public.attempts where user_id = tests.uid('alice')), 0, 'the attempts are gone');
select is(
  (select count(*)::integer from public.evaluations where attempt_id = current_setting('tests.alice_attempt')::uuid),
  0,
  'the evaluations are gone'
);
select is((select count(*)::integer from public.evaluation_feedback where user_id = tests.uid('alice')), 0, 'the feedback is gone');

select results_eq(
  $$ select (select count(*)::integer from public.profiles where id = tests.uid('bob')),
            (select count(*)::integer from public.attempts where user_id = tests.uid('bob')) $$,
  $$ values (1, 1) $$,
  'other users'' data is untouched'
);

select * from finish();
rollback;

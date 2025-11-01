begin;
select plan(8);

select tests.create_user('alice');
select tests.create_user('bob');
insert into public.usage_events (user_id, kind) values (tests.uid('bob'), 'transcription');

select tests.authenticate_as_coach();

select is_empty('select id from public.usage_events', 'without a user the coach sees no usage');
select throws_ok(
  $$ insert into public.usage_events (user_id, kind) values (tests.uid('alice'), 'transcription') $$,
  '42501',
  null,
  'without a user the coach cannot record usage'
);

select tests.authenticate_as_coach('alice');

select lives_ok(
  $$ insert into public.usage_events (user_id, kind) values (tests.uid('alice'), 'transcription') $$,
  'the coach records usage for the current user'
);
select results_eq(
  'select user_id from public.usage_events',
  $$ values (tests.uid('alice')) $$,
  'the coach sees only the current user''s usage'
);
select throws_ok(
  $$ insert into public.usage_events (user_id, kind) values (tests.uid('bob'), 'transcription') $$,
  '42501',
  null,
  'the coach cannot record usage for another user'
);
select throws_ok(
  $$ delete from public.usage_events $$,
  '42501',
  null,
  'the coach cannot delete usage, so a quota cannot be reset'
);

reset role;
select tests.authenticate_as('alice');

select throws_ok(
  'select id from public.usage_events',
  '42501',
  null,
  'users cannot read usage'
);

reset role;
delete from auth.users where id = tests.uid('alice');

select is(
  (select count(*)::integer from public.usage_events where user_id = tests.uid('alice')),
  0,
  'deleting an account deletes its usage'
);

select * from finish();
rollback;

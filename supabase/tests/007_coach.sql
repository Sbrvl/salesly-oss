begin;
select plan(29);

select tests.create_user('alice');
select tests.create_user('bob');
select tests.complete_profile('alice');
update public.profiles set context = 'Sells payroll software' where id = tests.uid('alice');
select set_config('tests.alice_attempt', tests.create_attempt(tests.uid('alice'), 40::smallint)::text, true);
select set_config('tests.bob_attempt', tests.create_attempt(tests.uid('bob'), 50::smallint)::text, true);
insert into public.evaluation_feedback (attempt_id, user_id, agrees)
values (current_setting('tests.alice_attempt')::uuid, tests.uid('alice'), false);

-- Without app.user_id the coach sees scenarios but no user data.
select tests.authenticate_as_coach();

select ok((select count(*)::integer from public.scenarios) > 83, 'the coach reads scenarios without a user');
select is_empty('select id from public.attempts', 'without a user the coach sees no attempts');
select is_empty('select attempt_id from public.evaluations', 'without a user the coach sees no evaluations');
select is_empty('select id from public.profiles', 'without a user the coach sees no profiles');
select throws_ok(
  $$ insert into public.attempts (user_id, scenario_id, mode, prompt, answer)
     select tests.uid('alice'), id, 'text', prompt, 'An answer.' from public.scenarios limit 1 $$,
  '42501',
  null,
  'without a user the coach cannot record attempts'
);

select tests.authenticate_as_coach('alice');

select results_eq(
  'select user_id from public.attempts',
  $$ values (tests.uid('alice')) $$,
  'the coach sees only the current user''s attempts'
);

select results_eq(
  'select score from public.evaluations',
  $$ values (40::smallint) $$,
  'the coach sees only the current user''s evaluations'
);

select results_eq(
  'select product_area, role_title, product_name, product_summary, context from public.profiles',
  $$ values ('ai', 'Account executive', 'Northwind Vector DB', 'A vector database for retrieval-augmented search', 'Sells payroll software') $$,
  'the coach reads the current user''s profile fields that ground feedback'
);

select lives_ok(
  $$ insert into public.attempts (user_id, scenario_id, mode, prompt, answer)
     select tests.uid('alice'), id, 'voice', prompt, 'A transcribed answer.'
     from public.scenarios where slug = 'interview-greatest-strength' $$,
  'the coach records an attempt for the current user'
);

select throws_ok(
  $$ insert into public.attempts (user_id, scenario_id, mode, prompt, answer)
     select tests.uid('bob'), id, 'text', prompt, 'An answer.' from public.scenarios limit 1 $$,
  '42501',
  null,
  'the coach cannot record an attempt for another user'
);

select lives_ok(
  $$ update public.attempts set status = 'evaluated' where answer = 'A transcribed answer.' $$,
  'the coach updates status'
);

select results_eq(
  $$ with updated as (update public.attempts set status = 'failed' where user_id = tests.uid('bob') returning 1)
     select count(*)::integer from updated $$,
  $$ values (0) $$,
  'the coach cannot update another user''s attempts'
);

select throws_ok(
  $$ update public.attempts set user_id = tests.uid('bob') $$,
  '42501',
  null,
  'the coach cannot move an attempt to another user'
);

select throws_ok(
  $$ update public.attempts set answer = 'Rewritten.' $$,
  '42501',
  null,
  'the coach cannot rewrite an answer'
);

select lives_ok(
  $$ insert into public.evaluations (attempt_id, score, criteria, red_flags, follow_ups, summary, model, prompt_version, rubric_version)
     select id, 72, '[]', '[]', '[]', 'Solid.', 'test-model', 'v1', 1
     from public.attempts where answer = 'A transcribed answer.' $$,
  'the coach records an evaluation for the current user'
);

select throws_ok(
  $$ insert into public.evaluations (attempt_id, score, criteria, red_flags, follow_ups, summary, model, prompt_version, rubric_version)
     values (current_setting('tests.bob_attempt')::uuid, 90, '[]', '[]', '[]', 'Forged.', 'test-model', 'v1', 1) $$,
  '42501',
  null,
  'the coach cannot record an evaluation for another user''s attempt'
);

select throws_ok(
  $$ update public.evaluations set score = 100 $$,
  '42501',
  null,
  'the coach cannot change a stored score'
);

select throws_ok(
  $$ delete from public.evaluations $$,
  '42501',
  null,
  'the coach cannot delete evaluations'
);

select throws_ok(
  $$ delete from public.attempts $$,
  '42501',
  null,
  'the coach cannot delete attempts'
);

select throws_ok(
  'select display_name from public.profiles',
  '42501',
  null,
  'the coach cannot read display names'
);

select throws_ok(
  $$ update public.profiles set role_title = 'Changed' $$,
  '42501',
  null,
  'the coach cannot update profiles'
);

select throws_ok(
  'select * from public.skill_progress',
  '42501',
  null,
  'the coach cannot read progress'
);

select throws_ok(
  'select * from auth.users',
  '42501',
  null,
  'the coach cannot read auth.users'
);

select lives_ok(
  $$ update public.scenarios set embedding = array_fill(0.1::real, array[384])::extensions.vector
     where slug = 'interview-greatest-strength' $$,
  'the coach stores scenario embeddings'
);

select throws_ok(
  $$ update public.scenarios set title = 'Changed' $$,
  '42501',
  null,
  'the coach cannot edit scenario content'
);

select throws_ok(
  $$ insert into public.scenarios (slug, kind, title, topic, skill, difficulty, situation, prompt, rubric, reference_answer)
     values ('forged', 'sales', 't', 't', 's', 1, 's', 'p', '{"criteria": [{}], "red_flags": []}', 'r') $$,
  '42501',
  null,
  'the coach cannot insert scenarios'
);

select throws_ok(
  'select * from public.evaluation_feedback',
  '42501',
  null,
  'the coach cannot read user feedback'
);

select throws_ok(
  'select public.delete_my_account()',
  '42501',
  null,
  'the coach cannot delete accounts'
);

reset role;

select is(
  (select count(*)::integer from public.attempts
   where user_id = tests.uid('alice') and status = 'evaluated' and answer = 'A transcribed answer.'),
  1,
  'the coach''s writes are stored'
);

select * from finish();
rollback;

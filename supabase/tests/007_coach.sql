begin;
select plan(16);

select tests.create_user('alice');
update public.profiles set role_title = 'Account executive', context = 'Sells payroll software' where id = tests.uid('alice');
insert into public.evaluation_feedback (attempt_id, user_id, agrees)
values (tests.create_attempt(tests.uid('alice'), 40::smallint), tests.uid('alice'), false);

select tests.authenticate_as_coach();

select lives_ok(
  $$ insert into public.attempts (user_id, scenario_id, mode, prompt, answer)
     select tests.uid('alice'), id, 'voice', prompt, 'A transcribed answer.'
     from public.scenarios where slug = 'interview-greatest-strength' $$,
  'the coach records an attempt'
);

select lives_ok(
  $$ update public.attempts set status = 'evaluated', embedding = array_fill(0.1::real, array[384])::extensions.vector
     where answer = 'A transcribed answer.' $$,
  'the coach updates status and embedding'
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
  'the coach records an evaluation'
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

select results_eq(
  'select focus::text, role_title, context from public.profiles',
  $$ values ('sales', 'Account executive', 'Sells payroll software') $$,
  'the coach reads the profile fields that ground feedback'
);

select throws_ok(
  'select display_name from public.profiles',
  '42501',
  null,
  'the coach cannot read display names'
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
  (select count(*)::integer from public.attempts where status = 'evaluated' and embedding is not null),
  1,
  'the coach''s writes are stored'
);

select * from finish();
rollback;

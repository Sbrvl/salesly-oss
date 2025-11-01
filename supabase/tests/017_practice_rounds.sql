begin;
select plan(38);

select tests.create_user('alice');
select tests.create_user('bob');
select tests.create_user('carol');
select tests.complete_profile('alice', 'ai', 'Account executive');
select tests.complete_profile('bob', 'data', 'SDR/BDR');

create temporary table stage_order (stage text, position integer);
insert into stage_order
select stage, position
from unnest(array['opener', 'gatekeeper', 'discovery', 'technical', 'objection', 'pricing', 'procurement', 'closing'])
  with ordinality as s(stage, position);
grant select on stage_order to authenticated;

-- Starting a round

select tests.authenticate_as('carol');

select throws_ok(
  'select public.start_round(5)',
  '22023', 'profile incomplete', 'a user without a complete profile cannot start a round'
);

select tests.authenticate_as('alice');

select throws_ok('select public.start_round(2)', '22023', 'round size must be 3 to 8', 'a round has at least 3 moments');
select throws_ok('select public.start_round(9)', '22023', 'round size must be 3 to 8', 'a round has at most 8 moments');

select lives_ok(
  $$ select set_config('tests.round', (public.start_round(5)).id::text, true) $$,
  'a user starts a round of 5'
);

select is(
  (select cardinality(scenario_ids) from public.practice_rounds where id = current_setting('tests.round')::uuid),
  5,
  'the round holds 5 scenarios'
);

select is(
  (select count(distinct s.id)::integer from public.practice_rounds r
   join public.scenarios s on s.id = any (r.scenario_ids)
   where r.id = current_setting('tests.round')::uuid and s.archived_at is null and s.product_area = 'ai'),
  5,
  'every scenario is distinct, active and in the user''s product area'
);

select ok(
  (select bool_and(o.position >= coalesce(lag_position, 0)) from (
     select o.position, lag(o.position) over (order by u.n) as lag_position
     from public.practice_rounds r
     cross join unnest(r.scenario_ids) with ordinality as u(id, n)
     join public.scenarios s on s.id = u.id
     join stage_order o on o.stage = s.call_stage
     where r.id = current_setting('tests.round')::uuid
   ) o),
  'the round is in call order, opener to closing'
);

select ok(
  (select scenario_ids = public.pick_round_scenarios(seed, size) from public.practice_rounds
   where id = current_setting('tests.round')::uuid),
  'the pick is reproducible from the seed'
);

select isnt(
  public.pick_round_scenarios(1, 5),
  public.pick_round_scenarios(2, 5),
  'another seed draws another round'
);

-- Tamper-proof

select throws_ok(
  $$ insert into public.practice_rounds (seed, size, scenario_ids)
     select 1, 3, array_agg(id) from (select id from public.scenarios where archived_at is null order by slug limit 3) s $$,
  '42501', null, 'a user cannot insert a round with scenarios of their choosing'
);

select throws_ok(
  $$ insert into public.practice_rounds (seed, size) values (7, 3) $$,
  '42501', null, 'a user cannot choose the seed of a round'
);

select lives_ok(
  $$ insert into public.practice_rounds (size) values (3) $$,
  'a direct insert of a size alone is accepted'
);

select set_config('tests.direct', (select id::text from public.practice_rounds where size = 3), true);

select ok(
  (select scenario_ids = public.pick_round_scenarios(seed, size) and cardinality(scenario_ids) = 3
   from public.practice_rounds where id = current_setting('tests.direct')::uuid),
  'the server draws the seed and the scenarios of a direct insert'
);

select throws_ok(
  $$ update public.practice_rounds set completed_at = now() $$,
  '42501', null, 'a user cannot complete a round'
);

select throws_ok(
  $$ update public.practice_rounds set scenario_ids = scenario_ids[1:3], size = 3 $$,
  '42501', null, 'a user cannot change the scenarios of a round'
);

select throws_ok(
  $$ delete from public.practice_rounds $$,
  '42501', null, 'a user cannot delete a round'
);

select tests.authenticate_as('bob');

select is_empty('select id from public.practice_rounds', 'a user cannot read another user''s rounds');

-- The ranking

select is(
  (select count(*)::integer from public.scenarios s
   where s.id = any (public.pick_round_scenarios(42, 3)) and s.product_area = 'data'),
  3,
  'picks come from the profile''s product area'
);

select ok(
  (select avg((s.call_stage in ('opener', 'gatekeeper', 'discovery', 'objection'))::integer)
   from generate_series(1, 40) seed
   cross join lateral unnest(public.pick_round_scenarios(seed, 3)) as p(pid)
   join public.scenarios s on s.id = p.pid)
  >
  (select count(*) filter (where call_stage in ('opener', 'gatekeeper', 'discovery', 'objection'))::numeric / count(*)
   from public.scenarios where archived_at is null and product_area = 'data' and difficulty = 1),
  'an SDR draws their stages more often than the library holds them'
);

select ok(
  (select bool_and(s.difficulty = 1) from unnest(public.pick_round_scenarios(42, 3)) as p(pid) join public.scenarios s on s.id = p.pid),
  'a new user starts at difficulty 1'
);

reset role;
-- Two scores of 70 or more at level 1 step bob up to level 2.
select tests.create_attempt(tests.uid('bob'), 80::smallint, now() - interval '30 days', (select slug from public.scenarios where archived_at is null and difficulty = 1 and product_area = 'saas' order by slug limit 1));
select tests.create_attempt(tests.uid('bob'), 75::smallint, now() - interval '29 days', (select slug from public.scenarios where archived_at is null and difficulty = 1 and product_area = 'saas' order by slug offset 1 limit 1));
select tests.authenticate_as('bob');

select ok(
  (select bool_and(s.difficulty = 2) from unnest(public.pick_round_scenarios(42, 3)) as p(pid) join public.scenarios s on s.id = p.pid),
  'two strong scores at a level move the next round up a level'
);

reset role;
select set_config('tests.seen', (select (array_agg(id))[1]::text from unnest((select scenario_ids from public.practice_rounds where user_id = tests.uid('alice') order by created_at limit 1)) id), true);
select tests.create_attempt(tests.uid('alice'), null, now() - interval '1 day', (select slug from public.scenarios where id = current_setting('tests.seen')::uuid));
select tests.authenticate_as('alice');

select ok(
  not (current_setting('tests.seen')::uuid = any (public.pick_round_scenarios((select seed from public.practice_rounds where id = current_setting('tests.round')::uuid), 5))),
  'a scenario attempted in the last 7 days is avoided when others remain'
);

reset role;
update public.scenarios set archived_at = now() where product_area = 'devtools' and archived_at is null
  and id not in (select id from public.scenarios where product_area = 'devtools' and archived_at is null order by slug limit 2);
select tests.complete_profile('carol', 'devtools', 'Founder');
select tests.authenticate_as('carol');

select is(
  cardinality(public.pick_round_scenarios(5, 3)),
  3,
  'an area with too few scenarios falls back to every area'
);

reset role;
select tests.create_user('dave');
select tests.complete_profile('dave', 'saas', 'Founder');
select set_config('tests.weak_skill', (select skill from public.scenarios where archived_at is null and product_area = 'saas' and difficulty = 1 order by slug limit 1), true);
create temporary table weak_counts (phase text, hits integer);
grant all on weak_counts to authenticated;
select tests.authenticate_as('dave');
insert into weak_counts
select 'before', count(*) from generate_series(1, 40) seed
cross join lateral unnest(public.pick_round_scenarios(seed, 3)) as p(pid)
join public.scenarios s on s.id = p.pid where s.skill = current_setting('tests.weak_skill');
reset role;
select tests.create_attempt(tests.uid('dave'), 20::smallint, now() - interval '30 days',
  (select slug from public.scenarios where archived_at is null and product_area = 'saas' and difficulty = 1 order by slug limit 1));
select tests.create_attempt(tests.uid('dave'), 90::smallint, now() - interval '30 days',
  (select slug from public.scenarios where archived_at is null and product_area = 'saas' and difficulty = 2
     and skill <> current_setting('tests.weak_skill') order by slug limit 1));
select tests.authenticate_as('dave');
insert into weak_counts
select 'after', count(*) from generate_series(1, 40) seed
cross join lateral unnest(public.pick_round_scenarios(seed, 3)) as p(pid)
join public.scenarios s on s.id = p.pid where s.skill = current_setting('tests.weak_skill');

select ok(
  (select hits from weak_counts where phase = 'after') > (select hits from weak_counts where phase = 'before'),
  'the weakest skill is drawn more often'
);

-- Attempts in rounds

reset role;
insert into public.practice_rounds (user_id, seed, size, scenario_ids)
select tests.uid('bob'), 1, 3, array_agg(id) from (select id from public.scenarios where archived_at is null order by slug limit 3) s;
select set_config('tests.bob_round', (select id::text from public.practice_rounds where user_id = tests.uid('bob')), true);
select tests.authenticate_as_coach('alice');

select throws_ok(
  $$ insert into public.attempts (user_id, scenario_id, mode, prompt, answer, round_id)
     select tests.uid('alice'), id, 'text', prompt, 'An answer.', current_setting('tests.bob_round')::uuid
     from public.scenarios where archived_at is null limit 1 $$,
  '23503', null, 'an attempt cannot point at another user''s round'
);

insert into public.attempts (user_id, scenario_id, mode, prompt, answer, round_id, status)
select tests.uid('alice'), r.scenario_ids[1], 'text', 'p', 'An answer.', r.id, 'evaluated'
from public.practice_rounds r where r.id = current_setting('tests.round')::uuid;

select throws_ok(
  $$ insert into public.attempts (user_id, scenario_id, mode, prompt, answer, round_id, status)
     select tests.uid('alice'), r.scenario_ids[1], 'text', 'p', 'Another answer.', r.id, 'evaluated'
     from public.practice_rounds r where r.id = current_setting('tests.round')::uuid $$,
  '23505', null, 'a round holds one evaluated attempt per scenario'
);

insert into public.attempts (user_id, scenario_id, mode, prompt, answer, round_id)
select tests.uid('alice'), r.scenario_ids[2], 'text', 'p', 'An answer.', r.id
from public.practice_rounds r where r.id = current_setting('tests.round')::uuid;

select throws_ok(
  $$ insert into public.attempts (user_id, scenario_id, mode, prompt, answer, round_id)
     select tests.uid('alice'), r.scenario_ids[2], 'text', 'p', 'A concurrent answer.', r.id
     from public.practice_rounds r where r.id = current_setting('tests.round')::uuid $$,
  '23505', null, 'a pending attempt holds its round moment'
);

select lives_ok(
  $$ insert into public.attempts (user_id, scenario_id, mode, prompt, answer, round_id, status)
     select tests.uid('alice'), r.scenario_ids[3], 'text', 'p', 'Failed '||n, r.id, 'failed'
     from public.practice_rounds r, generate_series(1, 2) n where r.id = current_setting('tests.round')::uuid $$,
  'failed attempts do not hold a round moment'
);

select lives_ok(
  $$ update public.practice_rounds set completed_at = now() where id = current_setting('tests.round')::uuid $$,
  'the coach completes the current user''s round'
);

select throws_ok(
  $$ update public.practice_rounds set scenario_ids = scenario_ids[1:3] $$,
  '42501', null, 'the coach cannot change the scenarios of a round'
);

-- Retired moments

reset role;
select set_config('tests.retire_round', (
  select id::text from public.practice_rounds where user_id = tests.uid('alice') and size = 3
), true);
insert into public.attempts (user_id, scenario_id, mode, prompt, answer, round_id, status)
select tests.uid('alice'), r.scenario_ids[1], 'text', 'p', 'An answer.', r.id, 'evaluated'
from public.practice_rounds r where r.id = current_setting('tests.retire_round')::uuid;
select tests.authenticate_as_coach('alice');

select public.settle_round(current_setting('tests.retire_round')::uuid);
select is(
  (select completed_at from public.practice_rounds where id = current_setting('tests.retire_round')::uuid),
  null,
  'a round with unanswered active moments stays open'
);

reset role;
update public.scenarios set archived_at = now()
where id in (select unnest(scenario_ids[2:3]) from public.practice_rounds where id = current_setting('tests.retire_round')::uuid);
select tests.authenticate_as_coach('alice');

select public.settle_round(current_setting('tests.retire_round')::uuid);
select isnt(
  (select completed_at from public.practice_rounds where id = current_setting('tests.retire_round')::uuid),
  null,
  'moments archived after the round started are skipped, so the round completes'
);

select tests.authenticate_as('alice');
select throws_ok(
  $$ select public.settle_round(gen_random_uuid()) $$,
  '42501', null, 'users cannot settle rounds'
);

-- One open round, a daily cap, and closing retired rounds when the next one starts

reset role;
select isnt(
  (select abandoned_at from public.practice_rounds where id = current_setting('tests.round')::uuid),
  null,
  'starting a round abandons the previous open one'
);
select throws_ok(
  $$ update public.practice_rounds set abandoned_at = null, completed_at = null where user_id = tests.uid('alice') $$,
  '23505', null, 'a user has at most one open round'
);

reset role;
select tests.create_user('erin');
select tests.complete_profile('erin', 'cloud', 'Founder');
select tests.authenticate_as('erin');
select set_config('tests.erin_first', (public.start_round(3)).id::text, true);
reset role;
update public.scenarios set archived_at = now()
where id in (select unnest(scenario_ids) from public.practice_rounds where id = current_setting('tests.erin_first')::uuid);
select tests.authenticate_as('erin');
select public.start_round(3);

select results_eq(
  $$ select completed_at is not null, abandoned_at is null from public.practice_rounds
     where id = current_setting('tests.erin_first')::uuid $$,
  $$ values (true, true) $$,
  'an open round left with only archived moments is completed, not abandoned, when the next starts'
);

select lives_ok(
  $$ select public.start_round(3) from generate_series(1, 18) $$,
  'a user may start 20 rounds in a day'
);
select throws_ok(
  $$ select public.start_round(3) $$,
  '53400', 'daily round limit reached', 'the 21st round in a day is refused'
);

select * from finish();
rollback;

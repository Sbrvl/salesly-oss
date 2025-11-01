begin;
select plan(4);

select tests.create_user('alice');
select tests.create_user('bob');
select tests.create_attempt(tests.uid('alice'));
select tests.create_attempt(tests.uid('bob'), 60::smallint);
select tests.create_attempt(tests.uid('bob'), null, now() - interval '25 hours');
select set_config(
  'tests.recent',
  (select count(*) from public.attempts where created_at > now() - interval '24 hours')::text,
  true
);

-- The coach needs no user scope: the count covers every user and reveals nothing else.
select tests.authenticate_as_coach();

select is(
  public.count_attempts_last_24h(),
  current_setting('tests.recent')::bigint,
  'the coach counts every user''s attempts of the last 24 hours'
);

select cmp_ok(
  public.count_attempts_last_24h(),
  '>=',
  2::bigint,
  'attempts of other users count, older ones do not'
);

reset role;
select tests.authenticate_as('alice');

select throws_ok(
  'select public.count_attempts_last_24h()',
  '42501',
  null,
  'users cannot count everyone''s attempts'
);

reset role;
select tests.authenticate_as_anon();

select throws_ok(
  'select public.count_attempts_last_24h()',
  '42501',
  null,
  'anonymous visitors cannot count attempts'
);

select * from finish();
rollback;

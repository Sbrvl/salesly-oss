begin;
select plan(13);

select tests.create_user('alice');
select tests.create_user('bob');

select is(
  (select display_name from public.profiles where id = tests.uid('alice')),
  'Alice',
  'signing up creates a profile named from the auth metadata'
);

select tests.authenticate_as('alice');

select results_eq(
  'select id from public.profiles',
  $$ values (tests.uid('alice')) $$,
  'a user reads only their own profile'
);

select lives_ok(
  $$ update public.profiles set display_name = 'Alice A.', product_area = 'ai', weekly_goal = 5 where id = tests.uid('alice') $$,
  'a user updates the editable columns of their profile'
);

select is(
  (select display_name from public.profiles where id = tests.uid('alice')),
  'Alice A.',
  'the update is stored'
);

select results_eq(
  $$ with updated as (update public.profiles set display_name = 'Hacked' where id = tests.uid('bob') returning 1) select count(*)::integer from updated $$,
  $$ values (0) $$,
  'a user cannot update someone else''s profile'
);

select throws_ok(
  $$ update public.profiles set created_at = now() - interval '1 year' where id = tests.uid('alice') $$,
  '42501',
  null,
  'a user cannot update a column outside the whitelist'
);

select throws_ok(
  $$ update public.profiles set id = gen_random_uuid() where id = tests.uid('alice') $$,
  '42501',
  null,
  'a user cannot change their profile id'
);

select throws_ok(
  $$ insert into public.profiles (id) values (gen_random_uuid()) $$,
  '42501',
  null,
  'a user cannot insert a profile'
);

select throws_ok(
  $$ delete from public.profiles where id = tests.uid('alice') $$,
  '42501',
  null,
  'a user cannot delete a profile'
);

select throws_ok(
  $$ update public.profiles set weekly_goal = 15 where id = tests.uid('alice') $$,
  '23514',
  null,
  'the weekly goal stays within 1 to 14'
);

select tests.authenticate_as_anon();

select throws_ok(
  'select * from public.profiles',
  '42501',
  null,
  'anon cannot read profiles'
);

reset role;

select is(
  (select display_name from public.profiles where id = tests.uid('bob')),
  'Bob',
  'the other user''s profile is unchanged'
);

select is(
  (select product_area from public.profiles where id = tests.uid('alice')),
  'ai',
  'the product area update is stored'
);

select * from finish();
rollback;

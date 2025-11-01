-- Snapshots of every grant, policy and executable function. Any new privilege fails here until
-- the expected list is updated on purpose, in the same change that adds it.
begin;
select plan(4);

select set_eq(
  $$
    select grantee::text collate "default", table_name::text collate "default", privilege_type::text collate "default"
     from information_schema.role_table_grants
     where table_schema = 'public' and grantee in ('anon', 'authenticated', 'salesly_coach')
  $$,
  $$ values
    ('authenticated', 'attempt_history', 'SELECT'),
    ('authenticated', 'attempts', 'SELECT'),
    ('authenticated', 'evaluation_feedback', 'SELECT'),
    ('authenticated', 'practice_rounds', 'SELECT'),
    ('authenticated', 'profiles', 'SELECT'),
    ('authenticated', 'skill_progress', 'SELECT'),
    ('salesly_coach', 'attempts', 'INSERT'),
    ('salesly_coach', 'attempts', 'SELECT'),
    ('salesly_coach', 'evaluations', 'INSERT'),
    ('salesly_coach', 'evaluations', 'SELECT'),
    ('salesly_coach', 'practice_rounds', 'SELECT'),
    ('salesly_coach', 'scenarios', 'SELECT'),
    ('salesly_coach', 'usage_events', 'SELECT')
  $$,
  'table-level grants match the snapshot'
);

select set_eq(
  $$
    select c.grantee::text collate "default", c.table_name::text collate "default", c.column_name::text collate "default", c.privilege_type::text collate "default"
     from information_schema.column_privileges c
     where c.table_schema = 'public'
       and c.grantee in ('anon', 'authenticated', 'salesly_coach')
       and not exists (
         select 1 from information_schema.role_table_grants t
         where t.table_schema = 'public' and t.grantee = c.grantee
           and t.table_name = c.table_name and t.privilege_type = c.privilege_type
       )
  $$,
  $$ values
    ('authenticated', 'evaluation_feedback', 'agrees', 'INSERT'),
    ('authenticated', 'evaluation_feedback', 'agrees', 'UPDATE'),
    ('authenticated', 'evaluation_feedback', 'attempt_id', 'INSERT'),
    ('authenticated', 'evaluation_feedback', 'note', 'INSERT'),
    ('authenticated', 'evaluation_feedback', 'note', 'UPDATE'),
    ('authenticated', 'evaluations', 'attempt_id', 'SELECT'),
    ('authenticated', 'evaluations', 'created_at', 'SELECT'),
    ('authenticated', 'evaluations', 'criteria', 'SELECT'),
    ('authenticated', 'evaluations', 'follow_ups', 'SELECT'),
    ('authenticated', 'evaluations', 'model', 'SELECT'),
    ('authenticated', 'evaluations', 'prompt_version', 'SELECT'),
    ('authenticated', 'evaluations', 'red_flags', 'SELECT'),
    ('authenticated', 'evaluations', 'rubric_version', 'SELECT'),
    ('authenticated', 'evaluations', 'score', 'SELECT'),
    ('authenticated', 'evaluations', 'summary', 'SELECT'),
    ('authenticated', 'practice_rounds', 'scenario_ids', 'INSERT'),
    ('authenticated', 'practice_rounds', 'seed', 'INSERT'),
    ('authenticated', 'practice_rounds', 'size', 'INSERT'),
    ('authenticated', 'profiles', 'context', 'UPDATE'),
    ('authenticated', 'profiles', 'display_name', 'UPDATE'),
    ('authenticated', 'profiles', 'focus', 'UPDATE'),
    ('authenticated', 'profiles', 'onboarded_at', 'UPDATE'),
    ('authenticated', 'profiles', 'product_area', 'UPDATE'),
    ('authenticated', 'profiles', 'product_name', 'UPDATE'),
    ('authenticated', 'profiles', 'product_summary', 'UPDATE'),
    ('authenticated', 'profiles', 'role_title', 'UPDATE'),
    ('authenticated', 'profiles', 'weekly_goal', 'UPDATE'),
    ('authenticated', 'scenarios', 'archived_at', 'SELECT'),
    ('authenticated', 'scenarios', 'buyer_persona', 'SELECT'),
    ('authenticated', 'scenarios', 'call_stage', 'SELECT'),
    ('authenticated', 'scenarios', 'created_at', 'SELECT'),
    ('authenticated', 'scenarios', 'difficulty', 'SELECT'),
    ('authenticated', 'scenarios', 'id', 'SELECT'),
    ('authenticated', 'scenarios', 'product_area', 'SELECT'),
    ('authenticated', 'scenarios', 'kind', 'SELECT'),
    ('authenticated', 'scenarios', 'prompt', 'SELECT'),
    ('authenticated', 'scenarios', 'rubric_version', 'SELECT'),
    ('authenticated', 'scenarios', 'rubric', 'SELECT'),
    ('authenticated', 'scenarios', 'situation', 'SELECT'),
    ('authenticated', 'scenarios', 'skill', 'SELECT'),
    ('authenticated', 'scenarios', 'slug', 'SELECT'),
    ('authenticated', 'scenarios', 'title', 'SELECT'),
    ('authenticated', 'scenarios', 'topic', 'SELECT'),
    ('salesly_coach', 'attempts', 'status', 'UPDATE'),
    ('salesly_coach', 'practice_rounds', 'completed_at', 'UPDATE'),
    ('salesly_coach', 'profiles', 'context', 'SELECT'),
    ('salesly_coach', 'profiles', 'focus', 'SELECT'),
    ('salesly_coach', 'profiles', 'id', 'SELECT'),
    ('salesly_coach', 'profiles', 'product_area', 'SELECT'),
    ('salesly_coach', 'profiles', 'product_name', 'SELECT'),
    ('salesly_coach', 'profiles', 'product_summary', 'SELECT'),
    ('salesly_coach', 'profiles', 'role_title', 'SELECT'),
    ('salesly_coach', 'scenarios', 'embedding', 'UPDATE'),
    ('salesly_coach', 'usage_events', 'kind', 'INSERT'),
    ('salesly_coach', 'usage_events', 'user_id', 'INSERT')
  $$,
  'column-level grants match the snapshot'
);

select set_eq(
  $$
    select tablename::text collate "default", policyname::text collate "default", roles::text, cmd
     from pg_policies
     where schemaname = 'public'
  $$,
  $$ values
    ('attempts', 'coach reads the current user''s attempts', '{salesly_coach}', 'SELECT'),
    ('attempts', 'coach records attempts for the current user', '{salesly_coach}', 'INSERT'),
    ('attempts', 'coach updates the current user''s attempts', '{salesly_coach}', 'UPDATE'),
    ('attempts', 'users read their own attempts', '{authenticated}', 'SELECT'),
    ('evaluation_feedback', 'users give feedback on evaluations of their own attempts', '{authenticated}', 'INSERT'),
    ('evaluation_feedback', 'users read their own feedback', '{authenticated}', 'SELECT'),
    ('evaluation_feedback', 'users update their own feedback', '{authenticated}', 'UPDATE'),
    ('evaluations', 'coach reads the current user''s evaluations', '{salesly_coach}', 'SELECT'),
    ('evaluations', 'coach records evaluations for the current user', '{salesly_coach}', 'INSERT'),
    ('evaluations', 'users read evaluations of their own attempts', '{authenticated}', 'SELECT'),
    ('practice_rounds', 'coach completes the current user''s rounds', '{salesly_coach}', 'UPDATE'),
    ('practice_rounds', 'coach reads the current user''s rounds', '{salesly_coach}', 'SELECT'),
    ('practice_rounds', 'users read their own rounds', '{authenticated}', 'SELECT'),
    ('practice_rounds', 'users start their own rounds', '{authenticated}', 'INSERT'),
    ('profiles', 'coach reads the current user''s profile', '{salesly_coach}', 'SELECT'),
    ('profiles', 'users read their own profile', '{authenticated}', 'SELECT'),
    ('profiles', 'users update their own profile', '{authenticated}', 'UPDATE'),
    ('scenarios', 'coach reads scenarios', '{salesly_coach}', 'SELECT'),
    ('scenarios', 'coach stores scenario embeddings', '{salesly_coach}', 'UPDATE'),
    ('scenarios', 'signed-in users read scenarios', '{authenticated}', 'SELECT'),
    ('usage_events', 'coach reads the current user''s usage', '{salesly_coach}', 'SELECT'),
    ('usage_events', 'coach records usage for the current user', '{salesly_coach}', 'INSERT')
  $$,
  'policies match the snapshot'
);

select set_eq(
  $$
    select r.rolname::text collate "default", p.proname::text collate "default"
     from pg_proc p
     join pg_namespace n on n.oid = p.pronamespace
     cross join pg_roles r
     where n.nspname = 'public'
       and r.rolname in ('anon', 'authenticated', 'salesly_coach')
       and has_function_privilege(r.oid, p.oid, 'execute')
  $$,
  $$ values
    ('authenticated', 'delete_my_account'),
    ('authenticated', 'get_reference_answer'),
    ('authenticated', 'pick_round_scenarios'),
    ('authenticated', 'render_scenario_text'),
    ('authenticated', 'start_round'),
    ('salesly_coach', 'count_attempts_last_24h'),
    ('salesly_coach', 'render_scenario_text')
  $$,
  'executable public functions match the snapshot'
);

select * from finish();
rollback;

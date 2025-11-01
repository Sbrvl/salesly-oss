-- LOCAL DEVELOPMENT ONLY. This password is public. Never apply this file to a hosted project:
-- do not run `supabase db push --include-seed` or `supabase db reset --linked`.
-- Production enables the role with its own generated password; see supabase/README.md.
alter role salesly_coach with login password 'salesly-coach-local-dev';

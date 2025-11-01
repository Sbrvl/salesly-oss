-- A service-wide safety budget: the coach refuses new attempts once all users together have made
-- GLOBAL_DAILY_ATTEMPT_LIMIT of them in 24 hours. Row-level security shows the coach only one
-- user's rows, so the count runs as the function owner and returns nothing but the number.

create index attempts_created_at_idx on public.attempts (created_at);

create function public.count_attempts_last_24h()
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select count(*) from public.attempts where created_at > now() - interval '24 hours';
$$;

revoke execute on function public.count_attempts_last_24h() from public, anon, authenticated;
grant execute on function public.count_attempts_last_24h() to salesly_coach;

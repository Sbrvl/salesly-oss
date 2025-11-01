# Database

Migrations, row level security, pgTAP policy tests and scenario data for Salesly.

```sh
supabase start      # local stack; applies migrations and seed.sql
supabase db reset   # rebuild the local database from scratch
supabase test db    # run the policy tests in supabase/tests
```

Scenario data lives in `supabase/data`. After editing it, regenerate the seed migration with
`python3 supabase/scripts/build_scenarios.py`; CI fails if the committed file is stale.

## The coach role in production

Migrations create `salesly_coach` without a login. `seed.sql` gives it a known password for local
development only, so never apply the seed to a hosted project (no `supabase db push --include-seed`,
no `supabase db reset --linked`). To enable the role in production, run this once in the SQL editor
with a freshly generated password, and store the password only in the coach service's environment:

```sql
alter role salesly_coach with login password '<generated>';
```

The coach must start every transaction with `select set_config('app.user_id', '<user id>', true)`,
using the `sub` of the verified user token. Its policies only match that user's rows; without the
setting it sees and writes nothing.

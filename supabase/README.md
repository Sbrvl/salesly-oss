# Database

Migrations, row level security, pgTAP policy tests and scenario data for Salesly.

```sh
supabase start      # local stack; applies migrations and seed.sql
supabase db reset   # rebuild the local database from scratch
supabase test db    # run the policy tests in supabase/tests
```

Scenario data lives in `supabase/data/tech_sales_scenarios.json`: one moment of a tech sales phone
call per item, with its call stage, product area, buyer persona, rubric for a spoken answer and
reference answer. After editing it, regenerate the migration with
`python3 supabase/scripts/build_scenarios.py`; CI fails if the committed file is stale. The
generated migration archives (`archived_at = now()`) every scenario that is not in the file and
upserts the rest, so old attempts keep pointing at readable rows. Once it has been applied to a
hosted project, point `OUTPUT` in the script at a new timestamp for the next change.

Text fields may use two placeholders, `{product}` and `{product_summary}`, filled from the
user's profile by `public.render_scenario_text(template, product_name, product_summary)`, the only
implementation, which the web app and the coach both call. A CHECK on `scenarios` rejects any
other brace. Archived rows (the 59 generic objections and 24 interview questions from before
[D21](../docs/decisions.md#d21-tech-sales-phone-calls-only)) are the only ones allowed to keep the
`interview` kind.

Random rounds live in `practice_rounds`. `start_round(size)` picks 3 to 8 active scenarios with
`pick_round_scenarios(seed, size)` as the calling user and stores them in call order; the insert
policy accepts only that pick for the row's seed. The ranking is described in
[architecture.md](../docs/architecture.md#choosing-scenarios).

To apply new migrations to a running local stack without wiping it, use `supabase migration up`.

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

# Deploy

The production setup is Supabase cloud for Postgres and Auth, the coach on Fly.io and the web app
on Vercel ([D16](decisions.md#d16-deployment)). Each needs the values below; nothing else is shared
between them. Do the steps in order.

## 1. Supabase cloud

1. Create a project at [supabase.com/dashboard](https://supabase.com/dashboard) and note its
   reference (the `<ref>` in `https://<ref>.supabase.co`).
2. Apply the migrations from your clone. This pushes the schema, policies and scenarios only:

   ```sh
   supabase link --project-ref <ref>
   supabase db push
   ```

   Never add `--include-seed` and never run `supabase db reset --linked`: `supabase/seed.sql`
   holds the public local password of the coach role.

3. Enable the coach's login with a fresh password, in the SQL editor:

   ```sql
   alter role salesly_coach with login password '<generated, for example openssl rand -base64 32>';
   ```

   The coach's `DATABASE_URL` is the **session pooler** string from Connect in the dashboard, with
   the user changed to `salesly_coach.<ref>` and this password. Store it only in the coach's
   secrets.

4. Authentication settings:
   - **URL configuration:** set the Site URL to your web app's URL and add
     `https://<your-domain>/auth/callback` to the redirect URLs.
   - **Anonymous sign-ins:** enable them (Sign In / Providers). They power the first rep without an
     account; turn them off to require email.
   - **Rate limits:** lower the anonymous sign-ins per hour to what your budget allows. Each guest
     can submit at most `DAILY_ATTEMPT_LIMIT` answers a day, but that does not bound the number of
     guests: `GLOBAL_DAILY_ATTEMPT_LIMIT` on the coach does (see [step 2](#spend-cap)).
   - **CAPTCHA, on for any public deployment:** in Attack Protection, enable CAPTCHA with the
     Cloudflare Turnstile provider and paste the Turnstile **secret** key there. Create the widget
     in the Cloudflare dashboard (Turnstile, Add widget, with your domain), and set its **site** key
     as `NEXT_PUBLIC_TURNSTILE_SITE_KEY` in Vercel (step 3). The onboarding then shows the widget
     and sends its token with the guest sign-in. Set both or neither: with CAPTCHA on and no site
     key, Supabase rejects every guest sign-in.
   - **Email:** set up custom SMTP. The built-in sender is limited to a few emails an hour.

5. Note the project URL and the publishable key (Project Settings, API Keys). The web app and the
   coach need the URL; only the web app needs the publishable key. Neither ever needs the secret
   key.

## 2. Coach on Fly.io

[services/coach/fly.toml](../services/coach/fly.toml) runs one shared-CPU machine with 1 GB of
memory that stops when idle and starts on the next request. The image already contains the
embedding model, so a cold start downloads nothing.

```sh
cd services/coach
fly launch --no-deploy --copy-config --name <your-coach-app>
fly secrets set \
  DATABASE_URL='postgresql://salesly_coach.<ref>:<password>@<pooler-host>:5432/postgres' \
  SUPABASE_URL='https://<ref>.supabase.co' \
  LLM_API_KEY='<OpenRouter key>' \
  APP_URL='https://<your-domain>'
fly deploy
```

Optional secrets: `STT_API_KEY` for voice, `LANGFUSE_PUBLIC_KEY` and `LANGFUSE_SECRET_KEY` for
tracing, the limits below, and the model variables from [.env.example](../.env.example). Never
set `SUPABASE_JWT_SECRET` or `SUPABASE_JWT_ISSUER` in production: tokens are verified against
the project's JWKS.

<a id="spend-cap"></a>

### The spend cap

Anyone can become a guest, so the per-user limits alone do not bound the bill.
`GLOBAL_DAILY_ATTEMPT_LIMIT` does: once all users together have submitted that many answers in
the last 24 hours, the coach answers 429 with `Retry-After` until the oldest one ages out. Size it
from your budget:

```text
cost per attempt  ≈ grading    3,000 in × $1/M + 1,200 out × $5/M      = $0.0090
                  + coaching   3,200 in × $0.10/M + 350 out × $0.50/M  = $0.0005
                  ≈ $0.0095 with the default models (a re-grade adds up to one more grading call)

daily cap         = GLOBAL_DAILY_ATTEMPT_LIMIT × cost per attempt
                    2,000 (default) × $0.0095 ≈ $19 a day, at most about $570 a month
                    budget of $5 a day → GLOBAL_DAILY_ATTEMPT_LIMIT=500
```

`curl https://<your-coach-app>.fly.dev/v1/config` shows the cost per attempt for the models you
configured. Keep a monthly credit limit on the OpenRouter key as the last line of defence. Voice
has its own per-user cap, `DAILY_TRANSCRIPTION_LIMIT` (60 by default); a transcription costs a
fraction of a cent.

Set `fly secrets set GLOBAL_DAILY_ATTEMPT_LIMIT=500` (or your number) with the other secrets.

Then embed the scenarios once (and again after changing `EMBEDDING_MODEL`):

```sh
fly ssh console -C "python -m coach.embed_scenarios"
```

Check it: `curl https://<your-coach-app>.fly.dev/v1/config` returns the models and the estimated
cost per attempt.

## 3. Web app on Vercel

Import the repository in Vercel and set **Root Directory** to `apps/web`; the framework preset and
pnpm are detected. Environment variables, for Production and Preview:

| Variable                               | Value                                                 |
| -------------------------------------- | ----------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | `https://<ref>.supabase.co`                           |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | the publishable key (`sb_publishable_...`)            |
| `COACH_URL`                            | `https://<your-coach-app>.fly.dev` (server-side only) |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY`       | the Turnstile site key (step 1.4), for public sites   |

`/api/attempts` stays open while an answer is graded, usually 10 to 30 seconds, so the function
duration limit of your plan must be above a minute. After the first deploy, put the Vercel URL in
Supabase's Site URL and redirect URLs (step 1.4) and in the coach's `APP_URL`.

## 4. CI secrets

The pull request checks need no secrets. The calibration evals run on `main`, nightly and on
demand, and are skipped until the model key exists:

```sh
gh secret set LLM_API_KEY                # a key with a monthly credit limit
gh secret set LANGFUSE_PUBLIC_KEY        # optional
gh secret set LANGFUSE_SECRET_KEY        # optional
```

The coverage badges are JSON files on an orphan `badges` branch, rewritten by the
`coverage-badges` job after each run on `main`. CI never pushes to `main`, so branch protection
on `main` needs no exception. Do not protect the `badges` branch.

## Running the production images locally

`make docker` builds the same coach image and the web app's standalone image
([apps/web/Dockerfile](../apps/web/Dockerfile)) and runs them against the local Supabase stack with
`docker-compose.yml`. The browser bundle is built with `http://127.0.0.1:54321`, which your browser
reaches; inside the containers that address is the container itself, so the web server uses
`SUPABASE_INTERNAL_URL=http://host.docker.internal:54321` and the coach the same host. To use
Ollama from the containers, set `LLM_BASE_URL=http://host.docker.internal:11434/v1` in `.env`.

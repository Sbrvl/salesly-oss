# Blockers that need the maintainer

Work continues around these. Each item says exactly what to do.

## 1. Revoke the leaked OpenRouter key (required before going public)

A live OpenRouter key was committed to the original prototype repository (`DEPLOYMENT_CONFIG.md`
and two route handlers, commits `88275b1` and `c453c9f`, pushed to `main` and `shihab`). This
repository was created with clean history and never contained it, but the key must still be revoked:

1. Open https://openrouter.ai/settings/keys.
2. Delete the key whose prefix starts with `sk-or-v1-97fb`.
3. Create a new key, set a monthly credit limit, and keep it only in local `.env` files and CI secrets.
4. Check the activity page for usage you do not recognise.

## 2. Decide what happens to the original repository

The old repository still holds the key in its history, including in GitHub's hidden pull-request
refs, which a force-push cannot remove. Recommended: keep it private and archive it (Settings,
Archive this repository), then rename this repository to `salesly` when it is ready.
Alternatively, force-push this history to the old repository's `main`; that needs an explicit yes,
and the hidden refs would remain, so it is not recommended.

## 3. Add CI secrets for the live evaluation suite

The calibration evals call a real model and run on `main`, nightly and on demand. They are skipped
until the secret exists:

```sh
gh secret set LLM_API_KEY --repo Sbrvl/salesly-oss          # the new OpenRouter key
gh secret set LANGFUSE_PUBLIC_KEY --repo Sbrvl/salesly-oss  # optional, for traces
gh secret set LANGFUSE_SECRET_KEY --repo Sbrvl/salesly-oss  # optional
```

## 4. Optional: rotate the prototype's other credentials

The Auth0 client secret and the Supabase service-role key were never committed, but they were in
the prototype's local build cache. The new app does not use Auth0 or the service-role key. Rotate
them (Auth0 dashboard, Applications, Settings; Supabase dashboard, Project Settings, API) or delete
the Auth0 application.

# Blockers that need the maintainer

Work continues around these. Each item says exactly what to do. Items marked OWNER only the
repository owner can do.

## 1. OWNER: revoke the leaked OpenRouter key, then confirm

A live OpenRouter key was committed to the original prototype repository. This repository was
created with clean history and never contained it, but the key itself is still valid until revoked:

1. Open https://openrouter.ai/settings/keys.
2. Delete the key whose prefix starts with `sk-or-v1-97fb`.
3. Create a new key with a monthly credit limit; keep it only in your local `.env` and CI secrets.
4. Check the activity page for usage you do not recognise.
5. Confirm here (or on the PR) that it is revoked. Nothing goes public before that.

## 2. OWNER: decide the old private repository's fate

`salesly-oss` has clean history, so the old repository is no longer needed. It still holds the key
in its history, including GitHub's hidden pull-request refs, which a force-push cannot remove.
Recommended: archive it (Settings, General, Archive this repository) or delete it (Settings,
General, Danger zone, Delete this repository). A force-push of the clean history onto the old
`main` is not recommended and would need your explicit yes.

## 3. OWNER: add the CI secrets for the nightly evals

The calibration evals call a real model on `main`, nightly and on demand, and are skipped until
the key exists:

```sh
gh secret set LLM_API_KEY --repo Sbrvl/salesly-oss          # the new OpenRouter key
gh secret set STT_API_KEY --repo Sbrvl/salesly-oss          # optional, voice
gh secret set LANGFUSE_PUBLIC_KEY --repo Sbrvl/salesly-oss  # optional, traces
gh secret set LANGFUSE_SECRET_KEY --repo Sbrvl/salesly-oss  # optional
```

## 4. OWNER: make the repository public when ready

After item 1 is confirmed: Settings, General, Danger zone, Change repository visibility, Public.
Agents never change visibility.

## 5. Optional: rotate the prototype's other credentials

The Auth0 client secret and the old Supabase project's keys were never committed; they were only
in a local `.env.local` of the prototype. The new app uses neither Auth0 nor a service-role key.
To be thorough, rotate them (Auth0 dashboard, Applications, Settings; Supabase dashboard, Project
Settings, API Keys) or delete the Auth0 application and the old Supabase project.

## Process notes (no action needed)

- **Reviews:** the Codex CLI usage limit was hit at 13:14 UTC (it resets around 17:10 UTC). PRs
  #13, #14, #17, #19 and #20 were therefore reviewed by one independent agent reviewer each, without
  Codex; #16 got two agent reviews (the second covered the workspace restyle). Running Codex over
  those PRs once the limit resets is a cheap extra check.
- **Rate limits:** GitHub's secondary rate limits on content creation slowed PR creation and review
  replies; the agents waited and retried rather than batching faster.

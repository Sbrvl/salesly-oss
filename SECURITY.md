# Security

## Reporting a vulnerability

Report it privately through GitHub: the repository's **Security** tab, then **Report a
vulnerability** ([direct link](https://github.com/Sbrvl/salesly-oss/security/advisories/new)). Do not open a public issue. Include the steps to reproduce and the impact you
expect. You will get an acknowledgement within a week, and credit in the fix's release notes if you
want it.

## Scope

In scope: this repository's code and configuration (web app, coach, database policies, CI), and
the default deployment described in [docs/deploy.md](docs/deploy.md). Particularly interesting:
reading or writing another user's data, writing a score that the coach did not compute, bypassing
the daily limit, and prompt injection that changes a grade without supporting words in the answer.

Out of scope: vulnerabilities in Supabase, Vercel, Fly.io or model providers themselves (report
those to them), denial of service by volume, and findings that need a compromised device.

## What the app stores

- **Account:** the Supabase Auth user (an email address once a guest adds one), and the profile
  fields the user enters: display name, focus, role, context and weekly goal.
- **Practice:** the text of each answer (voice answers as the corrected transcript, plus pace,
  filler and pause numbers), and each evaluation: levels, quotes, follow-ups, summary, score, model,
  token counts and cost. Audio is never stored or logged.
- **Sent to third parties:** answers and profile context go to the configured model provider
  (OpenRouter by default, which is asked not to retain data); audio goes to the speech-to-text
  provider when voice is enabled; traces go to Langfuse only if it is configured.

Users can delete their account from Settings, which removes their profile, attempts, evaluations
and feedback.

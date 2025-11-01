# Decisions

Important decisions were put to a panel of independent reviewers, each with a different perspective: a staff engineer, a product designer, a security reviewer, a recruiter reading the repository, and a skeptical end user. They answered independently, without seeing each other's answers, and the strongest answer was chosen. Research behind the decisions is in [research.md](research.md); the plan that follows from them is in [plan.md](plan.md).

Each entry records the context, the options, the panel views that weighed in, the decision and its consequences.

## D1. Supabase Auth replaces Auth0, with an anonymous first rep

**Context.** The prototype used Auth0 for identity and Supabase for data, with every route on the service-role key and no Row Level Security. Users had to sign up before seeing any feedback.

**Options considered.**

- Keep Auth0 and map its users into Supabase
- Supabase Auth with email only
- Supabase Auth with anonymous sign-in, upgraded to email later

**Panel views.**

- Staff engineer: agree; `auth.uid()` in RLS is the simplification, cloners configure one provider, and Auth0 users are not migrated.
- Security reviewer: agree; check auth in every handler with `getClaims()`, never only in the proxy, and only the URL and publishable key are public.
- Product designer: the payoff must arrive before any account wall; sign-up comes after the first score.
- Skeptical user: having to sign up just to try one rep would make me leave.

**Decision.** Supabase Auth replaces Auth0. A visitor gets an anonymous session so the first rep happens before an account wall (the Duolingo pattern), and is asked to save their progress with an email afterwards.

**Consequences.** One identity provider, and RLS policies can rely on `auth.uid()`. Anonymous users count against the same daily attempt limit, and anonymous accounts that never upgrade need periodic cleanup.

## D2. Next.js web app plus a Python coach service

**Context.** The prototype inlined LLM calls, prompts and JSON parsing in 800-line route handlers.

**Options considered.**

- All TypeScript, with LangGraph.js in Next.js route handlers
- Next.js web plus a Python coach service

**Panel views.**

- Staff engineer: agree with a hard boundary; every model call goes through the coach, otherwise there are two prompt stacks. Generate TS types from the OpenAPI schema.
- Security reviewer: the coach verifies the forwarded user token and confirms ownership before every write.
- Recruiter: a coach that can be called from anywhere shows clean boundaries.

**Decision.** Next.js renders the UI, handles auth and reads through RLS; it never calls an LLM. The Python coach is the only writer of attempts and evaluations. All-TypeScript was rejected because the coach gives one place for prompts, the eval harness and the trust boundary, and Python has the stronger ecosystem for evals and embeddings.

**Consequences.** Two runtimes to build, test and deploy. The contract between them is typed from the coach's OpenAPI schema, and streaming is proxied through a Next.js route handler.

## D3. LangGraph for the evaluation pipeline

**Context.** The pipeline grades, verifies quotes, scores, then writes follow-ups and a coach summary, and the UI streams intermediate stages.

**Options considered.**

- Plain asyncio functions
- LangGraph

**Panel views.**

- Recruiter: LangGraph on a linear pipeline is name-dropping; use it only for a real branch or loop, otherwise write down why not.
- Staff engineer: use it only if the graph actually branches, such as a retry when quote verification fails; otherwise asyncio is the more senior choice.

**Decision.** Use LangGraph, because the pipeline has a conditional re-grade loop (criteria with unsupported evidence), a parallel branch (follow-ups and the coach summary), and needs streaming of intermediate state. The graph is kept honest: no node exists only to make the graph look bigger.

**Consequences.** Streaming and fake-model testing come from LangGraph. If the loop or the branch is ever removed, the decision should be revisited in favour of plain asyncio.

## D4. Evidence-checked, deterministic scoring

**Context.** The prototype let the model produce the final score, so scores were neither reproducible nor explainable, and a failure returned a fake 75. Unexplained scores are the top complaint about competitors (see [research.md](research.md)).

**Options considered.**

- The model returns a 0-100 score
- The model grades criteria and code computes the score

**Panel views.**

- Staff engineer: the strongest decision; quote matching must normalise case, whitespace and punctuation with a small fuzzy threshold, or honest answers get capped.
- Security reviewer: reject quotes that are not in the answer, compute and clamp the total in code, and ignore any model-supplied total; this limits prompt injection.
- Recruiter: scores computed in code with the model only extracting evidence is what shows you know LLMs make things up.
- Skeptical user: a 0-100 score feels fake; lead with per-skill levels and quotes from my answer.
- Product designer: show the score last, after the criteria, so people read reasons before the number.

**Decision.** The model grades each criterion on a 0-3 level (Missing, Developing, Solid, Strong) and must quote the answer. Code verifies each quote (exact words after normalising case, punctuation, spacing, curly quotes and NFC; a first draft allowed a small fuzzy tolerance, dropped because it verified "We can guarantee" against "We cannot guarantee"), re-grades unsupported criteria once, then computes the 0-100 score deterministically with red-flag penalties. The UI leads with per-criterion levels and evidence; the number comes second. Prompt and rubric versions are stored on every evaluation.

**Consequences.** Scores are reproducible from stored levels and explainable by quote. A criterion that stays unsupported drops to Missing and is marked unsupported, which can feel harsh when a transcript differs slightly from the model's quote. Checking quotes stops invented evidence, not an answer that tells the grader what to quote, so text addressed to the grader is screened in code: it cannot be evidence and it costs a red-flag penalty, and one span can back at most two criteria.

## D5. Embeddings have a job

**Context.** The first draft used pgvector for "similar scenarios", which no feature needed.

**Options considered.**

- No embeddings
- Similar-scenario search
- Progress memory plus a reference-answer anchor

**Panel views.**

- Staff engineer: as written it is name-dropping; keep embeddings only with a real job, such as retrieving the nearest reference answer as an anchor. An exact scan is enough at this size; bake the model into the image.
- Recruiter: "similar scenarios" is decoration; retrieve the user's own past mistakes and show that it changes the output.

**Decision.** Embeddings retrieve the user's own past attempts on similar scenarios (progress memory for the coach summary) and the closest reference answer as an anchor for the grader. They use local fastembed `BAAI/bge-small-en-v1.5` (384 dimensions), so no extra key. An exact scan is fine at this size; an HNSW index is there for growth.

**Consequences.** No embedding API key or cost. The coach image is larger because the model is baked in.

**Revision (PR 4 review).** The reference-answer anchor was dropped: another scenario's reference could reach a user who had not answered it through the grader's unverified rationale, and the user's own answer steered which one was picked. Embeddings now have one job, progress memory, comparing scenarios (title, situation and prompt; never the reference answer) at a 0.8 cosine threshold measured on the seed data. Answers are no longer embedded, so the service never loads the model and `attempts.embedding` is dropped; only the scenario backfill uses it.

## D6. Voice: record, transcribe, correct, then evaluate

**Context.** Speech recognition errors and slow replies are the top complaints about voice competitors; a missing text fallback was criticised in Interview Warmup.

**Options considered.**

- Realtime voice roleplay
- Record, transcribe and submit
- Record, transcribe, let the user correct the transcript, then evaluate

**Panel views.**

- Staff engineer: state clearly that it is record-then-submit; cap upload size and duration; fall back to segment timestamps if word timestamps are missing.
- Security reviewer: cap audio at 10 MB and 120 s in both services, check magic bytes, and never keep the audio.
- Skeptical user: filler and pace numbers are trustworthy because they are objective; mobile-friendly voice matters.
- Recruiter: filler-word and pace analysis is fine as a small feature, not a headline.

**Decision.** Record, transcribe with Groq `whisper-large-v3-turbo` (any OpenAI-compatible endpoint works) with word timestamps, let the user correct the transcript, then evaluate. Delivery metrics (pace, fillers, pauses) are computed in code and shown next to the score, never inside it. Not realtime.

**Consequences.** Transcription errors are never scored. No realtime roleplay; see D12.

## D7. Remove the leaderboard

**Context.** The prototype's public leaderboard exposed users' emails and LinkedIn URLs.

**Options considered.**

- Keep it, anonymised
- Make it opt-in
- Remove it

**Panel views.**

- Product designer: a public ranking of interview answers puts people off; compare with your own last attempt and use a weekly goal instead of a daily streak.
- Security reviewer: agree; if it ever returns, read from a view with an opt-in handle and score only.
- Staff engineer: agree, and purge the PII it held.
- Skeptical user: I would ignore or resent a daily streak.

**Decision.** The leaderboard is removed. Motivation comes from personal progress and a weekly goal instead of streaks.

**Consequences.** Less social pull, and much less reason to game the grader.

## D8. Evals: fake model on every PR, live model on main

**Context.** Scoring credibility needs a calibration suite, but live model calls cost money and fork PRs have no secrets.

**Options considered.**

- Live evals on every PR
- Deterministic tests on every PR, live calibration on main, nightly and on demand

**Panel views.**

- Staff engineer: change the trigger; run live evals on push to main, nightly and on manual dispatch, and publish the result. Fake-model tests stay on every PR.
- Recruiter: make the eval report the thing you show off, with case, expected range, actual score, quote verification, cost and latency.

**Decision.** Deterministic tests with a fake model run on every PR. The live-model calibration suite runs on main, nightly and on demand, and publishes a report.

**Consequences.** A PR can regress live scoring without CI noticing until it reaches main.

## D9. Trust model and abuse limits

**Context.** A public demo lets anyone spend the model budget, and the answer text is attacker-controlled input to the grader.

**Options considered.**

- Service-role key everywhere
- Dedicated database role with minimal grants, JWKS verification, rate limits

**Panel views.**

- Security reviewer: a `NOBYPASSRLS` coach role with its own policies; pin algorithms and check `aud`, `iss`, `exp`; per-user limits; answer length cap; nonce-delimited untrusted answer; a pgTAP test per policy.
- Staff engineer: verify against JWKS, not a shared secret; add a per-user daily evaluation cap counted in Postgres, which the first plan lacked.

**Decision.** A dedicated `salesly_coach` Postgres role with minimal grants and RLS policies. The Supabase JWT is verified against JWKS with pinned algorithms, audience and issuer. A per-user daily attempt limit is checked before any model call. Answers have length caps and are treated as untrusted data in prompts. No fake scores on failure: a failed evaluation says so.

**Consequences.** Every score in the database is one the grader produced. Users can hit the daily limit.

## D10. Scope: two rubric packs, authored scenarios

**Context.** The prototype had 365 sales scenarios, many of them industry variants of the same objection, and no interview content.

**Options considered.**

- Hundreds of generated interview questions
- Authored scenarios with one shared rubric schema

**Panel views.**

- Staff engineer: one rubric model with a `kind` discriminator; about 30 good interview questions is plenty; record where the sales data came from.
- Product designer: one schema, two default rubric packs; never show one kind's language to the other.
- Recruiter: cut to one polished flow per kind; breadth reads as hackathon.

**Decision.** Sales objections and interview questions share one rubric schema with two rubric packs. About 24 authored interview scenarios rather than hundreds of generated ones, and 59 sales templates from the prototype data with industry variants collapsed.

**Consequences.** Less content, each piece reviewed.

## D11. Core loop: retry with the follow-up and compare

**Context.** Competitors say what is wrong but rarely prove it was fixed.

**Options considered.**

- Single answers only
- Retry with a follow-up question and compare

**Panel views.**

- Product designer: highest value for low effort; a retry button on each follow-up and per-criterion deltas against the previous attempt.
- Skeptical user: retry with the follow-up is the closest thing to roleplay; side-by-side is proof I am improving.

**Decision.** Each follow-up question can be answered as a retry, compared with the previous attempt. The "I disagree with this score" feedback is kept as calibration data.

**Consequences.** Attempts form a retry chain (parent attempt).

## D12. Deferred to the roadmap

**Context.** Several ideas were valuable but would widen scope.

**Options considered.**

- Build now
- Defer

**Panel views.**

- Skeptical user: multi-turn roleplay and scenarios from my product page or job description are what I would pay for.
- Product designer: skip multi-turn roleplay and team dashboards for now; prep packs from a job description come after the core loop.
- Recruiter: an MCP server is genuine only if it is about 150 lines and reuses the coach; do it last.

**Decision.** Deferred: multi-turn roleplay, scenarios generated from a job description or product page, team and manager views, an MCP server (only if small and reusing the coach), and daily streaks (replaced by a weekly goal).

**Consequences.** The roadmap states these openly so users know what is missing.

## D13. Model choice is configuration

**Context.** Users self-host with their own keys, and costs must be visible.

**Options considered.**

- Hard-coded provider
- OpenRouter by default, any OpenAI-compatible endpoint

**Panel views.**

- Staff engineer: record the cost OpenRouter reports rather than a hand-kept price table.
- Security reviewer: allowlist model ids on the server; the client never chooses the model.
- Skeptical user: no picking a model before my first rep.

**Decision.** Grader `openai/gpt-6.1-terra` and coach `anthropic/claude-haiku-5.5` through OpenRouter by default; any OpenAI-compatible endpoint works. Cost per evaluation is recorded from OpenRouter's usage cost, with a price-table fallback, and an estimate per attempt is shown in settings.

**Consequences.** Scores depend on the grader model, which is stored on each evaluation.

## D14. Lint ratchet for the prototype

**Context.** The prototype code fails strict lint rules, and it is being replaced piece by piece.

**Options considered.**

- Fix everything first
- Exclude the prototype from lint
- Ratchet

**Decision.** Lint and formatting run with a ratchet during the rewrite: prototype files are listed in the ESLint and Prettier ignore lists, every other file must pass with zero warnings, and each file leaves the list when it is rewritten.

**Consequences.** New code is held to the full standard from the first PR; the ignore lists shrink to nothing as the prototype is replaced.

## D15. Clean history in a new repository

**Context.** The old repository's history contains leaked keys.

**Options considered.**

- Rewrite history and force-push the old repository
- Start a new repository with clean history

**Panel views.**

- Staff engineer: you need a fresh history or a filter-repo pass before going public.
- Recruiter: gitleaks in CI does not fix keys that are already in history.
- Security reviewer: a revoked key stays in the old repository's history until that repository is deleted or made private.

**Decision.** Start a new repository with clean history instead of force-pushing the old one, because GitHub keeps hidden pull-request refs of the old history that a force-push cannot remove.

**Consequences.** The old repository stays private. Leaked keys must still be revoked.

## D16. Deployment

**Context.** Two services, a database and auth need hosting with a cheap idle cost.

**Options considered.**

- Render for the coach
- Fly.io for the coach

**Panel views.**

- Staff engineer: pick Fly.io; it scales to zero and a baked-in model keeps cold starts acceptable; Render's free tier is slower to wake. Check function duration and SSE buffering on Vercel.

**Decision.** Vercel for the web app, Fly.io for the coach container (embedding model baked in), Supabase cloud for Postgres and Auth.

**Consequences.** Three providers to configure; local development stays `supabase start` plus `docker compose up`.

## D17. Database: the coach is the only writer of scores

**Context.** The prototype wrote to every table with the service-role key and let the browser submit attempts. Scores need to be trustworthy, and anonymous users must be able to practise.

**Options considered.**

- Users insert their own attempts, the coach writes evaluations
- The coach writes both attempts and evaluations through a dedicated role
- The coach uses the secret (service-role) key

**Decision.** Users can only read their own attempts and evaluations, update whitelisted profile columns, and give feedback on their own evaluations. A `salesly_coach` role (no login in migrations, no RLS bypass) is the only writer of attempts and evaluations, with column-level grants and its own policies. Every coach policy on user data is scoped to the user the coach names per transaction (`app.user_id`), so a coach query missing its user filter returns nothing instead of another user's answers. Reference answers and grading telemetry are not readable by users; `get_reference_answer()` reveals a reference answer only after an evaluated attempt on that scenario. A composite foreign key keeps retry chains within one user and one scenario, and `delete_my_account()` cascades every user row away. Snapshot tests pin every grant, policy and executable function. pgTAP tests in CI prove each rule and fail if a table ever lacks RLS or a policy.

**Consequences.** Every answer goes through the coach, even when grading fails (status `failed`). The coach's password is set per environment; the local one lives in `supabase/seed.sql`. Scenario data is generated into an upsert migration from `supabase/data`; once applied to a hosted project, data changes go into a new migration.

## D18. Web foundation: server-first data, one accent, no animation library

**Context.** PR 7 replaces the prototype UI with the base that the practice workspace and the landing page build on.

**Options considered.**

- Client-side data fetching with a browser Supabase client, or server components and server actions on the user's RLS-scoped client
- shadcn defaults, or a token set from the design research (OKLCH, one clay accent)
- `motion` for transitions now, or CSS transitions until an interaction needs more

**Decision.** Pages read on the server through `lib/data`, every function calls `requireUser()`, and mutations are zod-validated server actions; no browser Supabase client ships yet. Tokens follow research_design: warm neutrals, one clay accent used only for primary actions, the active nav item and evidence, Geist, a closed type scale. Motion stays in CSS (tw-animate-css) with reduced-motion handling; `motion` is added by the PR that needs a gesture or layout animation.

**Consequences.** No user data reaches the client bundle beyond what a page renders, and there is one place to audit reads. The practice workspace (PR 8) adds the browser client only if it needs realtime.

## D18. Landing and onboarding: the first rep before any account

**Context.** PR 9 replaces the placeholder hero with the marketing page and adds onboarding. The panel's strongest point was that feedback must arrive before any sign-up wall.

**Options considered.**

- Sign the visitor in anonymously when onboarding opens, or when it is submitted
- Redirect visitors without `onboarded_at` in `proxy.ts` (one profile query per request), or in the `(app)` layout, which already loads the profile
- A product screenshot in the hero, or the report built in HTML
- Instrument Serif everywhere, or only on marketing pages

**Decision.** The anonymous session is created by the `completeOnboarding` server action, at the end, so a visitor who leaves halfway leaves no empty account. It saves focus, role, context, weekly goal and `onboarded_at`, then opens the easiest scenario of the chosen kind, preferring one whose title, topic or skill shares words with the role (`/practice/<slug>?first=1`). The onboarding gate lives in the `(app)` layout. The hero report is HTML with linked quote and criterion hover. Instrument Serif is loaded by the landing page only; the app stays in Geist. Guests upgrade with `auth.updateUser({ email })` from a reusable `SaveProgressCard`; when email confirmation is off (local), the account is upgraded at once and the session is refreshed so it stops reading as a guest.

**Consequences.** Anonymous sign-ins depend on Supabase's per-IP limit; add a CAPTCHA before a public launch. The workspace (PR 8) shows `SaveProgressCard` after the first evaluation and can respect `sessionStorage['salesly:save-progress-later']`.

## D19. Practice workspace: the score comes last, evidence is the interface

**Context.** PR 8 turns the coach's event stream into the main screen of the product. The panels asked for reasons before the number, two-way evidence hover, a retry loop that proves improvement, and no lost answers.

**Options considered.**

- Show the `score` event as soon as it arrives, or hold it until the evaluation is saved
- Highlight evidence by searching for the quote text, or by the coach's offsets
- History as a flat list by date, or grouped by scenario
- A browser Supabase client for the stream, or the existing route-handler proxy

**Decision.** The reducer keeps the score aside and reveals it only on `done: evaluated`, after every criterion, the coach note and the follow-ups, with a count-up that is skipped under reduced motion; a failed save never shows a number. Evidence uses the coach's offsets converted from code points (Python) to UTF-16 (JavaScript), and falls back to the quote text when they disagree. History groups by scenario by default so the change column compares like with like, with a flat view one click away and a side peek instead of navigation. The stream stays on the PR 7 proxy; no browser client ships. Drafts live in sessionStorage per scenario and are cleared only once an evaluation is saved. The weekly goal counts graded attempts in UTC weeks.

**Consequences.** All stream logic is pure and unit-tested (parser, reducer, offsets, deltas, drafts, progress). A UTC week can end a few hours early or late for the user; a profile timezone fixes it when needed. Voice is wired end to end in the web app but was verified only up to the coach's 503 when speech-to-text is off.

## D20. Art direction: "The Highlighter"

**Context.** The owner asked for a look closer to Lemlist: sales-native, energetic and friendly. The first direction (Instrument Serif, clay accent, Aesop restraint) read calm and premium but generic, and the independent design review found the hero hid the product, the accent was diluted and the mobile shell was unfinished. The research boards studied lemlist, lemwarm, Instantly, Attio, Clay and Duolingo.

**Options considered.**

- Keep the editorial direction and only apply the review's fixes
- Copy Lemlist's language: blue or orange-on-white, 3D toy scenes, an astronaut mascot
- Take the structure the boards share and build it from Salesly's own proof, the highlighted quote

**Decision.** The third. Salesly's evidence is a quote from your answer, marked, with its level beside it, so the brand is a highlighter on paper:

- Kept from the boards: one bold, warm colour block per section and never a whole page of them, the real product UI shown large on a coloured stage, chunky pill controls, mono uppercase labels, a hatched divider, Duolingo's pressable onboarding cards and mascot reactions. Not kept: any of their assets, mascots, 3D scenes or exact colours.
- Palette (OKLCH, light and dark): paper neutrals; Grape violet as the one action colour; Marigold as the brand block colour; mint, sky and peach for landing blocks; an ink block; and four level colours (tint, text and underline each) that evidence marks and `LevelPill` share. The token `--accent` is the direction's "primary", so components keep their `accent` utilities. `lib/tokens.test.tsx` checks every documented pair: 4.5:1 for text, 3:1 for control borders, focus rings and mark underlines.
- Type: Bricolage Grotesque 700/800 for hero to h2, through `next/font/google`; Geist and Geist Mono stay for UI, body and labels. Instrument Serif is removed. The hero size is capped at 4.5rem so the headline sets on one line and the product mock lands in the first viewport at 1440 by 900.
- Pip, two quotation marks with a face, is the mascot: one SVG component whose states (idle, listening, thinking, cheering, hmm) are CSS only and still under reduced motion. It belongs in onboarding, empty states, error pages and waits such as grading, never on a report.
- Motion stays in CSS: the highlighter sweep on evidence marks plays once; the hero mock then steps through its criteria once and stops within five seconds (WCAG 2.2.2), and a visitor's hover ends it at once.
- The reading surfaces stay calm: the report, the app canvas and settings are paper and white, and evidence marks stay the loudest colour on screen.

**Consequences.** Colour blocks live on the landing page, login and onboarding moments only; the app gets them only as kind chips and empty states. The practice workspace inherits evidence and level colours from `.evidence` in `globals.css` and from `LevelPill`/`ScoreBadge`, so a new report component should use those instead of new colours. Guests now sign in from the browser on the login page too (the same `ensureGuestSession` call as onboarding, with the optional Turnstile token), and the `continueAsGuest` server action is gone.

## D21. Tech sales phone calls only

**Context.** The owner narrowed the product: Salesly is for sales roles only, and only tech sales, the calls made over the phone when selling software, AI models, data, security, developer tools or cloud. A later addendum made personalisation mandatory (every rep is about the learner's own product), added random rounds and restated that every score must stay explainable from stored data. The library was 59 generic objection templates generated from the prototype's CSV and 24 interview questions.

**Options considered.**

- Delete the old scenarios and their attempts, or archive them
- Keep `kind` as the main axis, or add call stage and product area
- Generate scenarios per user with a model, or author them once and adapt them with placeholders
- Pick a round's scenarios in the browser, or in Postgres

**Decision.**

- Every scenario is one moment of a tech sales phone call, tagged with `call_stage` (opener, gatekeeper, discovery, technical, objection, pricing, procurement, closing), `product_area` (saas, ai, data, security, devtools, cloud) and a `buyer_persona`. 76 scenarios are authored in `supabase/data/tech_sales_scenarios.json` from the research in [research.md](research.md#tech-sales-calls): every stage and area pair at least once, more depth on discovery, objections and pricing, difficulty 30/45/25%. A second pass reviewed 15 at random as a sales manager would and fixed their rubrics and reference answers.
- All 83 previous scenarios are **archived, not deleted** (`archived_at`): attempts and evaluations point at them, and history must stay readable and faithful. Practice lists only active scenarios, and the coach refuses new attempts on archived ones (422). The `interview` enum value stays for those rows only: `CHECK (kind = 'sales' OR archived_at IS NOT NULL)`.
- Personalisation is deterministic. Scenario text may hold `{product}` and `{product_summary}`, filled by one SQL function, `render_scenario_text`, that both the web app and the coach call; a CHECK forbids any other placeholder. The coach refuses attempts (409) until product area, role, product name and summary are set, stores the exact rendered line on the attempt, and passes the product to the models only inside the fenced, untrusted profile block, after the injection detector has scanned it. Rubrics and scoring are never personalised.
- Random rounds are picked in Postgres (`start_round`) from a server-drawn seed, with the ranking documented in [architecture.md](architecture.md#choosing-scenarios); users insert only a round's size and a trigger draws the seed and the scenarios, so a client can neither choose its scenarios nor grind seeds. Archived moments no longer hold a round open.
- Scenarios never describe the learner's product: situations name it only as `{product} ({product_summary})`, and the product area lives in the buyer and the moment. The build rejects descriptions such as "{product}, an HR platform", which would splice the learner's product into a different one.
- The coach's prompts (v4) speak as the buyer on a call: follow-ups are the buyer's next line, coaching is about spoken delivery. The calibration evals were rewritten for the new library and re-run; see [evals.md](evals.md).

**Consequences.** Past interview attempts stay visible in history but cannot be retried. Some situations describe a specific kind of product in an area (a GPU cloud, an accounts payable platform), so a learner whose product differs sees a slight mismatch; the product name is still theirs. The generated seed migration archives anything not in the data file, so removing a scenario from the JSON archives it on the next generated migration. The web app mirrors the round ranking for single "next" picks in `lib/recommend.ts`; the two must change together.

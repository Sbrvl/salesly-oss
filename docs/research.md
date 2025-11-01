# Research

Background for [plan.md](plan.md). Competitor, library and design research was done on 2026-12-19 with Firecrawl, the npm registry, PyPI and the GitHub releases API. G2 review bodies and Reddit threads blocked scraping, so those points come from G2 summary tags and search snippets. Vendor and competitor blogs were used only for product facts and cross-checked against pricing pages where possible.

## Competitors and what users say

| Product                      | Feedback model                                                        | Price                                    | Praise                                          | Complaints                                                          |
| ---------------------------- | --------------------------------------------------------------------- | ---------------------------------------- | ----------------------------------------------- | ------------------------------------------------------------------- |
| Yoodli [1]                   | Live roleplay; delivery and content feedback, follow-up pushback [2]  | Free 5 roleplays; $8 / $20 per month [1] | G2 4.8: actionable feedback, quick setup [3]    | Rigid reporting, persona controls; no sense of sales context [2][3] |
| Hyperbound [4]               | AI buyers, custom scorecards, real-call scoring linked to moments [5] | Free tier; enterprise quotes [4]         | G2 4.9: realistic buyers, faster ramp [6]       | Repetitive scenarios; scorecards need manager calibration [5]       |
| Second Nature [8]            | Separate knowledge and style scores on a timeline [7]                 | Quote only [8]                           | G2 4.7: consistent training, realistic sims [9] | Speech recognition errors, slow replies, too easy to win [9][10]    |
| Poised [11]                  | Real-time meeting feedback: hedging, fillers                          | $13-19 per month [11]                    | Real-time feedback, progress [12]               | Unexplained metric ratings, vague coaching [12]                     |
| Final Round AI [14]          | Mock interviews plus a live "copilot"                                 | From $25 per month [14]                  | Mock interviews, 4.7 on Product Hunt [15]       | Billing disputes, generic answers, cheating risk [13][16]           |
| Google Interview Warmup [17] | No grades: terms used, talking points covered                         | Free                                     | Judgement-free                                  | Vague prompts; no text fallback [17]                                |
| Exponent / Aced [19]         | Peer mocks plus AI feedback                                           | $12-20 per month [19]                    | Free peer practice [18]                         | Partner quality varies; replaced by ChatGPT [20][21]                |
| Orai [25]                    | Fillers, pace, clarity, energy                                        | $12.99 per month [25]                    | App Store 4.6 [25]                              | Bugs relative to price [25]                                         |

Lessons:

1. **Explain every score.** Unexplained numbers are Poised's top complaint [12]; a 90 a manager would grade 60 makes a tool useless [32]. Every criterion needs a reason and a quoted line.
2. **Generic feedback is the category's main complaint** [16][33][34]. Use a rubric per scenario.
3. **Make calibration visible.** Hyperbound's scorecards still need manager calibration [5]. Publish expected scores and run them in CI; stamp the rubric and model version on each report.
4. **Practice must not be too easy** [9][10][35].
5. **Voice quality decides retention** [9]. Offer a typed mode and an editable transcript; do not penalise transcription errors [17].
6. **Delivery metrics are expected but not a differentiator** [2][11][25]. Compute them deterministically, separate from the content score.
7. **Progress brings people back** [5][9][25][27].
8. **Pricing honesty and data trust matter** [1][13][16]. Self-hosting and clear retention are an advantage [30].
9. **"No grades" is a legitimate mode** [17].
10. **Practice, not cheating.** The most-starred repos in the space are live-interview copilots [31]; say plainly that Salesly is for rehearsal.

Sources: [1](https://yoodli.ai/pricing) · [2](https://www.exec.com/learn/yoodli-vs-mindtickle) · [3](https://www.g2.com/products/yoodli-inc-yoodli/reviews) · [4](https://www.hyperbound.ai/pricing) · [5](https://www.outflo.io/sales-tools/hyperbound) · [6](https://www.g2.com/products/hyperbound/reviews) · [7](https://www.capterra.ca/software/1012398/second-nature) · [8](https://www.secondnature.ai/pricing) · [9](https://www.g2.com/products/second-nature-ai/reviews) · [10](https://www.exec.com/learn/second-nature-vs-trainhq) · [11](https://poised.com/pricing) · [12](https://www.g2.com/products/poised/reviews) · [13](https://blog.loopcv.pro/final-round-ai-review/) · [14](https://www.finalroundai.com/pricing) · [15](https://www.producthunt.com/products/final-round-ai/reviews) · [16](https://uk.trustpilot.com/review/finalroundai.com?page=7) · [17](https://news.ycombinator.com/item?id=31605131) · [18](https://medium.com/javarevisited/review-is-pramp-by-exponent-good-for-system-design-and-algorithms-mock-interviews-83d62862cced) · [19](https://www.aced.io/upgrade) · [20](https://www.reddit.com/r/cs_interview_tools/comments/1y4wd1u/what_cs_interview_prep_tools_are_actually_worth/) · [21](https://www.reddit.com/r/techjobs/comments/1nilxjo/discussion_what_makes_the_best_interviewing_prep/) · [25](https://apps.apple.com/us/app/orai-public-speaking-coach/id1203178170) · [27](https://github.com/LingyiChen-AI/JadeAI) · [30](https://github.com/GoodHand-Off/ai-sales-roleplay) · [31](https://github.com/sohzm/cheating-daddy) · [32](https://www.simmie.ai/blog/best-ai-roleplay-for-sales-training) · [33](https://www.reddit.com/r/CareerAIForge/comments/1t23xp8/ai_interview_feedback_felt_too_generic_so_i_tried/) · [34](https://www.reddit.com/r/jobsearchhacks/comments/1rd3nvi/ai_mock_interviews_vs_real_human_feedback/) · [35](https://www.reddit.com/r/SaaS/comments/1tghvav/building_b2b_ai_roleplay_training_the_ai_is/)

## Open-source projects

| Repo                                                                                            | Stars | Takeaway                                                                                      |
| ----------------------------------------------------------------------------------------------- | ----- | --------------------------------------------------------------------------------------------- |
| [Tameyer41/liftoff](https://github.com/Tameyer41/liftoff)                                       | 1,535 | Whisper plus streamed feedback; unmaintained since 2023                                       |
| [LingyiChen-AI/JadeAI](https://github.com/LingyiChen-AI/JadeAI)                                 | 2,053 | Per-question scores, competency radar, score trends across sessions                           |
| [adrianhajdin/ai_mock_interviews](https://github.com/adrianhajdin/ai_mock_interviews)           | 577   | Tutorial-grade voice agent app                                                                |
| [aws-samples/sample-ai-sales-roleplay](https://github.com/aws-samples/sample-ai-sales-roleplay) | 44    | Separate scoring and feedback-analysis agents                                                 |
| [GoodHand-Off/ai-sales-roleplay](https://github.com/GoodHand-Off/ai-sales-roleplay)             | 5     | Strict JSON-schema scorecard with quoted lines, cost cap, no stored data: the pattern to copy |

## Libraries and versions checked on 2026-12-19

| Library                                                                                                                                            | Version                | What changes for us                                                                                                                                                             |
| -------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Next.js](https://nextjs.org/docs/app/api-reference/file-conventions/proxy)                                                                        | 16.5.3, React 19.3.1   | `middleware.ts` is now `proxy.ts` (Node runtime only); auth is still checked in every handler; `typedRoutes` is top-level                                                       |
| [@supabase/ssr](https://supabase.com/docs/guides/auth/server-side/creating-a-client), [supabase-js](https://supabase.com/docs/guides/api/api-keys) | 0.12.7, 2.120.1        | Publishable and secret keys replace anon and service_role (deprecated early 2027); `getClaims()` verifies locally via JWKS; `setAll` passes cache headers to apply in the proxy |
| [Supabase CLI](https://github.com/supabase/cli/releases/tag/v3.0.0)                                                                                | 3.7.0                  | v3: local by default, `--remote`, `[inbucket]` renamed `[local_smtp]`; pgTAP via `supabase test db`                                                                             |
| [pgvector](https://github.com/pgvector/pgvector)                                                                                                   | 1.0.0                  | HNSW with `vector_cosine_ops`; queries must use `<=>`; match functions `security invoker`                                                                                       |
| [LangGraph](https://docs.langchain.com/oss/python/langgraph/streaming)                                                                             | 1.3.5                  | `astream(..., version="v2")` typed stream parts; `GenericFakeChatModel` for [tests](https://docs.langchain.com/oss/python/langchain/test/unit-testing)                          |
| [langchain-openai with OpenRouter](https://openrouter.ai/docs/features/structured-outputs)                                                         | 1.8.11                 | `json_schema` strict structured output, `require_parameters`; [usage cost always returned](https://openrouter.ai/docs/use-cases/usage-accounting)                               |
| [Langfuse](https://langfuse.com/integrations/frameworks/langchain)                                                                                 | 5.3.0                  | v5 is OTel-based; `langfuse.langchain.CallbackHandler`; seeded trace ids per attempt                                                                                            |
| [fastembed](https://github.com/qdrant/fastembed)                                                                                                   | 0.10.0                 | `BAAI/bge-small-en-v1.5`, 384d, ~67 MB ONNX; bake into the image                                                                                                                |
| [Groq speech-to-text](https://console.groq.com/docs/speech-to-text)                                                                                | whisper-large-v3-turbo | $0.04 per audio hour, word timestamps with `verbose_json`                                                                                                                       |
| [OpenAI transcription](https://developers.openai.com/api/docs/guides/speech-to-text)                                                               | n/a                    | whisper-1 and gpt-4o-transcribe shut down 2027-02-26; no remaining model returns word timestamps                                                                                |
| [FastAPI](https://fastapi.tiangolo.com/tutorial/server-sent-events/)                                                                               | 0.168.3                | Native `fastapi.sse.EventSourceResponse`; sse-starlette no longer needed                                                                                                        |
| [pytest-asyncio](https://github.com/pytest-dev/pytest-asyncio/discussions/1171)                                                                    | 1.5.0                  | `event_loop` fixture removed; `asyncio_mode = "auto"`                                                                                                                           |
| [Tailwind CSS](https://ui.shadcn.com/docs/tailwind-v4), shadcn                                                                                     | 4.3.5, 4.24.1          | CSS-first `@theme`; OKLCH tokens; `sonner` replaces `toast`                                                                                                                     |

Models were picked from the live [OpenRouter model list](https://openrouter.ai/api/v1/models) filtered to `structured_outputs`, by price tier, not benchmarked.

## Design references

| Reference                                                                                             | Concrete finding                                                             | Rule we adopt                                                                |
| ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| [Linear](https://linear.app), [redesign post](https://linear.app/now/how-we-redesigned-the-linear-ui) | One accent, 15px body, theme generation moved to LCH, elevation via opacity  | OKLCH tokens, one accent, elevation without new hues                         |
| [Stripe pricing](https://stripe.com/pricing)                                                          | Two tracks, three reassurance bullets each; one soft negative-spread shadow  | Two tiers, shadow only on product mockups                                    |
| [Aesop](https://www.aesop.com)                                                                        | Cream background, `#333` text, 0-3px radius, a single shadow                 | Warm off-white, near-black text, square-ish corners                          |
| [Notion](https://www.notion.com)                                                                      | Cards on a sunken fill with a barely visible shadow                          | Cards use a fill, not border plus shadow                                     |
| [Duolingo teardown](https://screenrove.com/blog/duolingo-onboarding-flow)                             | A full lesson before any signup field; account asked as "save your progress" | First rep before an account; "save your score"                               |
| [Pentagram](https://pentagram.com)                                                                    | Hierarchy from size jumps, one typeface                                      | Two weights per screen; hierarchy from size and space                        |
| [Apple HIG motion](https://developer.apple.com/design/human-interface-guidelines/motion)              | Motion purposeful and optional, never the only cue                           | Honour `prefers-reduced-motion`; text or icon equivalent for every animation |

## READMEs worth copying

- [Langfuse](https://github.com/langfuse/langfuse): primary and secondary link rows, a bold one-paragraph pitch, features each with a link.
- [Dub](https://github.com/dubinc/dub): anchor nav, tech stack with a role per item, a common local-dev issues section.
- [Cal.diy](https://github.com/calcom/cal.diy): a product GIF straight after the title.
- [Vercel AI Chatbot](https://github.com/vercel/ai-chatbot): one-click deploy and environment variables split by where you deploy.

For Salesly: a short GIF of an answer, its evidence-backed report and a click on a quote; a one-line pitch; real badges only (CI, licence, eval pass rate); a small architecture diagram; "How evaluation works" with the eval report; a quickstart; known limitations.

## What this changed in the plan

- **Two-step voice with an editable transcript**: record, transcribe, let the user fix the transcript, then evaluate, so recognition errors are never scored.
- **"I disagree with this score" button** stored as calibration data.
- **Rubric and prompt version on every report.**
- **Levels shown before the number**: per-criterion levels and quotes first, the 0-100 score second.
- **Anonymous first rep** before any account wall, upgraded to email later.
- **Groq whisper-large-v3-turbo** for word timestamps, since OpenAI is retiring the models that return them.
- **Next 16 `proxy.ts`** instead of `middleware.ts`.
- **Supabase publishable keys and `getClaims()`**, JWKS verification in the coach.
- **FastAPI native SSE** instead of sse-starlette.
- **Langfuse v5** (OTel) for optional tracing.

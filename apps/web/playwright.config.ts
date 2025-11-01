import { defineConfig, devices } from '@playwright/test'

/**
 * End-to-end tests against a real local Supabase stack, the real coach and a production build of
 * the web app. The language model is replaced by e2e/mock-llm, so runs are deterministic and free.
 * A second web server runs the same build with COACH_URL pointing at a port nothing listens on,
 * for the coach-down path. Start Supabase first (make e2e does it all).
 */
// Uncommon ports, so a dev server or another project is never mistaken for the app under test.
// deadCoach is deliberately left unused.
const ports = { web: 3917, coach: 8917, llm: 4917, webNoCoach: 3918, deadCoach: 8918 }
export const NO_COACH_URL = `http://localhost:${ports.webNoCoach}`
const CI = !!process.env.CI
const free = { input_per_million: 0, output_per_million: 0 }

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  workers: CI ? 2 : undefined,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: CI
    ? [['github'], ['html', { open: 'never' }]]
    : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://localhost:${ports.web}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: `python3 e2e/mock-llm/server.py --port ${ports.llm}`,
      url: `http://127.0.0.1:${ports.llm}/healthz`,
      reuseExistingServer: false,
    },
    {
      command: `uv run --directory ../../services/coach uvicorn --factory coach.main:app_from_env --port ${ports.coach}`,
      url: `http://127.0.0.1:${ports.coach}/healthz`,
      reuseExistingServer: false,
      timeout: 180_000,
      env: {
        LLM_BASE_URL: `http://127.0.0.1:${ports.llm}/v1`,
        LLM_API_KEY: 'mock',
        GRADER_MODEL: 'mock/grader',
        COACH_MODEL: 'mock/coach',
        MODEL_PRICES: JSON.stringify({ 'mock/grader': free, 'mock/coach': free }),
        DAILY_ATTEMPT_LIMIT: '1000',
        STT_API_KEY: '',
        LANGFUSE_PUBLIC_KEY: '',
        LANGFUSE_SECRET_KEY: '',
      },
    },
    {
      command: `pnpm build && pnpm start --port ${ports.web}`,
      url: `http://localhost:${ports.web}`,
      reuseExistingServer: false,
      timeout: 300_000,
      env: { COACH_URL: `http://127.0.0.1:${ports.coach}` },
    },
    {
      // Started after the build above, so it reuses it.
      command: `pnpm start --port ${ports.webNoCoach}`,
      url: NO_COACH_URL,
      reuseExistingServer: false,
      env: { COACH_URL: `http://127.0.0.1:${ports.deadCoach}` },
    },
  ],
})

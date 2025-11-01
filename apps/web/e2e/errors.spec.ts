import { expect, test } from '@playwright/test'
import { NO_COACH_URL } from '../playwright.config'
import { ANSWER, startAsGuest, submitAnswer } from './helpers'

test.describe('with no coach running', () => {
  // A web server whose COACH_URL points at a closed port: the real route handler answers 502.
  test.use({ baseURL: NO_COACH_URL })

  test('the answer is kept and the error says the coach is not reachable', async ({ page }) => {
    await startAsGuest(page)
    const response = page.waitForResponse('**/api/attempts')
    await submitAnswer(page)
    expect((await response).status()).toBe(502)

    await expect(
      page.getByRole('alert').filter({ hasText: 'The coach is not reachable' }),
    ).toBeVisible()
    await expect(page.getByRole('textbox', { name: 'Your answer' })).toHaveValue(ANSWER)
  })
})

test.describe('UI states stubbed at the network layer', () => {
  test.beforeEach(async ({ page }) => {
    await startAsGuest(page)
  })

  test('after a failed send, Retry sends the same answer again', async ({ page }) => {
    // Fails the first request only, as an unreachable coach would, then lets Retry through.
    await page.route('**/api/attempts', (route) =>
      route.fulfill({ status: 502, json: { error: 'coach_unavailable' } }),
    )
    await submitAnswer(page)

    const alert = page.getByRole('alert').filter({ hasText: 'The coach is not reachable' })
    await expect(alert).toBeVisible()
    await page.unroute('**/api/attempts')
    await alert.getByRole('button', { name: /Retry|Try again/ }).click()
    await expect(page.getByRole('region', { name: 'Feedback' }).getByRole('status')).toHaveText(
      /Feedback ready/,
      { timeout: 20_000 },
    )
  })

  test('the daily limit explains when a slot frees up and keeps the answer', async ({ page }) => {
    // The coach's real limiter is covered by its own tests; here only the UI's rendering of a 429.
    await page.route('**/api/attempts', (route) =>
      route.fulfill({ status: 429, json: { detail: 'daily attempt limit reached' } }),
    )
    await submitAnswer(page)

    const alert = page.getByRole('alert').filter({ hasText: 'Daily limit reached' })
    await expect(alert).toContainText('rolling 24 hours')
    await expect(alert.getByRole('button')).toHaveCount(0)
    await expect(page.getByRole('textbox', { name: 'Your answer' })).toHaveValue(ANSWER)
  })
})

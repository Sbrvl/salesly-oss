import { expect, test } from '@playwright/test'
import { ANSWER, PRODUCT, startAsGuest, submitAnswer, waitForFeedback } from './helpers'

test.beforeEach(async ({ page }) => {
  await startAsGuest(page)
})

test('a text answer streams back levels with evidence, follow-ups, a summary and a score', async ({
  page,
}) => {
  await submitAnswer(page)
  const feedback = page.getByRole('region', { name: 'Feedback' })

  await expect(feedback.getByRole('status')).toHaveText(/Feedback ready\. Score \d+ out of 100/, {
    timeout: 20_000,
  })
  const criteria = feedback.getByRole('region', { name: 'Criteria' }).getByRole('listitem')
  await expect(criteria.first()).toBeVisible()
  expect(await criteria.count()).toBeGreaterThan(1)

  // Each level is backed by words from the answer, highlighted in place.
  const answer = page.getByRole('region', { name: 'Your answer' })
  const marks = answer.locator('mark')
  await expect(marks.first()).toBeVisible()
  for (const quote of await marks.allInnerTexts()) expect(ANSWER).toContain(quote)
  // The level is named on the mark, not shown by its tint alone.
  await expect(marks.first()).toHaveAttribute('title', /(Developing|Solid|Strong) evidence for /)
  await expect(answer.getByRole('list', { name: 'Evidence levels' })).toBeVisible()

  await criteria.first().getByRole('button', { name: 'Show the quote' }).click()
  await expect(answer.locator('[data-evidence]').first()).toBeVisible()

  await expect(
    feedback.getByRole('region', { name: 'Follow-up questions' }).getByRole('listitem'),
  ).toHaveCount(2)
  await expect(feedback.getByRole('region', { name: 'Coach' })).toContainText(
    'Your strongest line was',
  )

  // The database fills the example answer with the learner's product: no placeholder is left.
  await page.getByRole('button', { name: 'Example answer' }).click()
  const example = page.locator('#reference-answer')
  await expect(example).toContainText(PRODUCT.name)
  await expect(example).not.toContainText('{')
})

test('a quote the answer does not contain is caught and regraded', async ({ page }) => {
  // The mock invents one quote for answers that mention a "second look"; the coach's evidence
  // check rejects it and asks the model again, which now quotes the answer.
  const answer =
    'Let me take a second look at your numbers before we talk price. ' +
    'Clinics like yours usually save ten hours a week on scheduling.'
  await submitAnswer(page, answer)
  const feedback = page.getByRole('region', { name: 'Feedback' })

  await expect(feedback.getByRole('status')).toHaveText(/Taking a second look/)
  await expect(feedback.getByRole('status')).toHaveText(/Feedback ready/, { timeout: 20_000 })
  const marks = page.getByRole('region', { name: 'Your answer' }).locator('mark')
  await expect(marks.first()).toBeVisible()
  for (const quote of await marks.allInnerTexts()) expect(answer).toContain(quote)
  await expect(page.getByText('words the user never said')).toHaveCount(0)
})

test('retrying with a follow-up question links the new attempt to the first', async ({ page }) => {
  await submitAnswer(page)
  const feedback = page.getByRole('region', { name: 'Feedback' })
  await expect(feedback.getByRole('status')).toHaveText(/Feedback ready/, { timeout: 20_000 })

  const followUps = feedback.getByRole('region', { name: 'Follow-up questions' })
  const question = await followUps.getByRole('listitem').first().getByRole('paragraph').innerText()
  await followUps.getByRole('button', { name: 'Answer this' }).first().click()

  await expect(page.getByText(question)).toBeVisible()
  await submitAnswer(
    page,
    'Fair question about the competitor. Their price leaves out onboarding and support. ' +
      'A clinic like yours saved twelve hours in the first month with us.',
  )
  await expect(feedback.getByRole('status')).toHaveText(/Feedback ready/, { timeout: 20_000 })
  await expect(feedback.getByRole('region', { name: 'Since your last attempt' })).toBeVisible()
})

test('history and progress show the graded attempt', async ({ page }) => {
  const title = await page.getByRole('heading', { level: 1 }).innerText()
  await submitAnswer(page)
  await expect(page.getByRole('region', { name: 'Feedback' }).getByRole('status')).toHaveText(
    /Feedback ready/,
    { timeout: 20_000 },
  )

  await page.getByRole('link', { name: 'History' }).click()
  const attempts = page.getByRole('table', { name: 'Attempts' })
  await expect(attempts.getByRole('rowheader', { name: new RegExp(title) })).toBeVisible()
  await expect(attempts.getByRole('button', { name: /First try/ })).toBeVisible()

  await page.getByRole('link', { name: 'Progress' }).click()
  await expect(page.getByRole('region', { name: 'This week' })).toContainText('1 / 3')
  await expect(
    page
      .getByRole('region', { name: 'Recent attempts' })
      .getByRole('link', { name: new RegExp(title) }),
  ).toBeVisible()
})

test('a random round of three moments runs to a summary built from the stored scores', async ({
  page,
}) => {
  await page.goto('/practice')
  await page
    .getByRole('region', { name: 'Random round' })
    .getByRole('button', { name: '3 moments' })
    .click()
  await expect(page).toHaveURL(/\/practice\/rounds\/[0-9a-f-]+$/, { timeout: 20_000 })

  for (const moment of [1, 2, 3]) {
    await expect(page.getByText(`Moment ${moment} of 3`, { exact: true })).toBeVisible()
    await expect(page.getByText('On the line', { exact: true })).toBeVisible()
    await submitAnswer(page)
    await waitForFeedback(page)
    // One graded answer per moment: no retry inside a round.
    await expect(page.getByRole('button', { name: 'Try this scenario again' })).toHaveCount(0)
    await page
      .getByRole('button', { name: moment === 3 ? 'See the round summary' : 'Next moment' })
      .click()
  }

  await expect(page.getByRole('heading', { name: 'Round complete' })).toBeVisible()
  const moments = page.getByRole('region', { name: 'Moments' }).getByRole('listitem')
  await expect(moments).toHaveCount(3)
  await expect(page.getByRole('link', { name: /^Criteria and quotes/ })).toHaveCount(3)
  await expect(page.getByText('Average of the 3 stored scores.', { exact: false })).toBeVisible()

  // Each score opens the criteria and quotes behind it.
  await page
    .getByRole('link', { name: /^Criteria and quotes/ })
    .first()
    .click()
  await expect(page).toHaveURL(/\/history\/[0-9a-f-]+$/)
  await expect(page.locator('mark').first()).toBeVisible()
})

test('a round left halfway is resumed from history', async ({ page }) => {
  await page.goto('/practice')
  await page
    .getByRole('region', { name: 'Random round' })
    .getByRole('button', { name: '3 moments' })
    .click()
  await expect(page).toHaveURL(/\/practice\/rounds\//, { timeout: 20_000 })
  const roundUrl = page.url()
  await submitAnswer(page)
  await waitForFeedback(page)

  await page.getByRole('link', { name: 'History' }).click()
  const rounds = page.getByRole('region', { name: 'Random rounds' })
  await expect(rounds).toContainText('Round in progress · Moment 2 of 3')
  // The round's attempt is marked in the table, so the two can be matched.
  await expect(
    page.getByRole('table', { name: 'Attempts' }).getByText('Round', { exact: true }).first(),
  ).toBeVisible()
  await rounds.getByRole('link', { name: 'Resume' }).click()
  await expect(page).toHaveURL(roundUrl)
  await expect(page.getByText('Moment 2 of 3', { exact: true })).toBeVisible()
})

test('reloading while a round moment is grading never offers the moment twice', async ({
  page,
}) => {
  await page.goto('/practice')
  await page
    .getByRole('region', { name: 'Random round' })
    .getByRole('button', { name: '3 moments' })
    .click()
  await expect(page).toHaveURL(/\/practice\/rounds\//, { timeout: 20_000 })
  // "second look" makes the mock invent a quote, so the coach regrades after a pause: the
  // attempt is stored and still grading when the page reloads.
  await submitAnswer(
    page,
    'Let me take a second look at your usage before we talk price. Platform teams like yours set a hard cap per project.',
  )
  const status = page.getByRole('region', { name: 'Feedback' }).getByRole('status')
  await expect(status).toHaveText(/Taking a second look/)
  await page.reload()

  // The grading outlived the closed stream: the page replays it to the end. The moment is
  // never offered again: no answer box, and the round moves on from the stored score.
  const feedback = page.getByRole('region', { name: 'Feedback' })
  await expect(feedback.getByRole('status')).toHaveText(/Feedback ready/, { timeout: 30_000 })
  await expect(page.getByRole('textbox', { name: 'Your answer' })).toHaveCount(0)
  await expect(page.getByText('Your last answer to this moment could not be graded')).toHaveCount(0)
  await page.getByRole('button', { name: 'Next moment' }).click()
  await expect(page.getByText('Moment 2 of 3', { exact: true })).toBeVisible()
})

test('the command menu draws one round and says so while it does', async ({ page }) => {
  await page.goto('/practice')
  await page.getByRole('button', { name: /Search/ }).click()
  const menu = page.getByRole('dialog', { name: 'Command menu' })
  await menu.getByPlaceholder('Search scenarios, pages and actions').fill('random round 3')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/practice\/rounds\//, { timeout: 20_000 })
  await expect(page.getByText('Moment 1 of 3', { exact: true })).toBeVisible()
  await expect(page.getByText('Drawing your round…')).toHaveCount(0)
})

test('starting a round with one open warns first, and the old one reads as ended', async ({
  page,
}) => {
  const roundCard = page.getByRole('region', { name: 'Random round' })
  await page.goto('/practice')
  await roundCard.getByRole('button', { name: '3 moments' }).click()
  await expect(page).toHaveURL(/\/practice\/rounds\//, { timeout: 20_000 })
  const first = page.url()

  await page.goto('/practice')
  await roundCard.getByRole('button', { name: '5 moments' }).click()
  await expect(
    roundCard.getByText('You have a round in progress: resume or start over.'),
  ).toBeVisible()
  await roundCard.getByRole('button', { name: 'Start over with 5 moments' }).click()
  await expect(page.getByText('Moment 1 of 5', { exact: true })).toBeVisible({ timeout: 20_000 })

  await page.goto(first)
  await expect(
    page.getByRole('heading', { name: 'Round ended: you started a new one' }),
  ).toBeVisible()
  await page.getByRole('link', { name: 'Go to your new round' }).click()
  await expect(page.getByText('Moment 1 of 5', { exact: true })).toBeVisible()

  await page.goto('/history')
  await expect(page.getByRole('region', { name: 'Random rounds' })).toContainText('Round ended')
})

test('reloading a scenario mid-grading reconnects to the same attempt', async ({ page }) => {
  // "second look" makes the mock regrade after a pause, so the reload lands mid-grading.
  await submitAnswer(
    page,
    'Let me take a second look at your usage before we talk price. Platform teams like yours set a hard cap per project.',
  )
  const status = page.getByRole('region', { name: 'Feedback' }).getByRole('status')
  await expect(status).toHaveText(/Taking a second look/)
  await expect(page).toHaveURL(/\?attempt=[0-9a-f-]{36}$/)
  await page.reload()

  await expect(status).toHaveText(/Feedback ready/, { timeout: 30_000 })
  await expect(page.getByRole('textbox', { name: 'Your answer' })).toHaveCount(0)
  // A later reload shows the stored feedback rather than an empty answer box.
  await page.reload()
  await expect(page.getByRole('region', { name: 'Feedback' }).getByText(/\/\s*100/)).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Your answer' })).toHaveCount(0)

  // One attempt, not two.
  await page.goto('/history')
  await expect(page.getByRole('table', { name: 'Attempts' })).toContainText('1 attempt')
  await expect(page.getByRole('table', { name: 'Attempts' })).not.toContainText('2 attempts')
})

test('a retry being typed survives a reload', async ({ page }) => {
  await submitAnswer(page)
  await waitForFeedback(page)
  await page.getByRole('button', { name: 'Try this scenario again' }).click()
  await expect(page).not.toHaveURL(/attempt=/)
  const retry = 'A second go at this moment, written slowly and kept safe across a reload.'
  await page.getByRole('textbox', { name: 'Your answer' }).fill(retry)
  await page.reload()
  await expect(page.getByRole('textbox', { name: 'Your answer' })).toHaveValue(retry)
})

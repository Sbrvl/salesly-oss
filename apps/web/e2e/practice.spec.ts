import { expect, test } from '@playwright/test'
import { ANSWER, startAsGuest, submitAnswer } from './helpers'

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

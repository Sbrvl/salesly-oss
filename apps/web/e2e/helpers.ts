import { expect, type Page } from '@playwright/test'

/** An answer the mock LLM can quote: every sentence has at least three words. */
export const ANSWER =
  'I hear you, usage pricing can feel like a blank cheque for a platform team. ' +
  'Can I ask what your monthly token volume looks like today? ' +
  'Teams like yours usually set a hard cap per project, which keeps the bill within ten percent of forecast.'

export const PRODUCT = {
  name: 'Northwind Vector DB',
  summary: 'A vector database for AI search, billed by usage.',
}

/** Answers the product step with the test product. */
export async function fillProduct(page: Page) {
  await page.getByRole('textbox', { name: 'Product name' }).fill(PRODUCT.name)
  await page.getByRole('textbox', { name: 'What it does, and for whom' }).fill(PRODUCT.summary)
}

/** Goes through onboarding as a guest with the mouse and lands on the first scenario. */
export async function startAsGuest(page: Page) {
  await page.goto('/onboarding')
  await page.getByRole('radio', { name: /^AI/ }).check({ force: true })
  await page.getByRole('button', { name: /Continue/ }).click()
  await page.getByRole('textbox', { name: 'Your role, in one line' }).fill('Account executive')
  await page.getByRole('button', { name: /Continue/ }).click()
  await fillProduct(page)
  await page.getByRole('button', { name: /Continue/ }).click()
  await page.getByText('3 a week').click()
  await page.getByRole('button', { name: /Start my first rep/ }).click()
  await expect(page).toHaveURL(/\/practice\/[^/?]+\?first=1/, { timeout: 20_000 })
}

/** Types an answer in the workspace and sends it. */
export async function submitAnswer(page: Page, answer = ANSWER) {
  await page.getByRole('textbox', { name: 'Your answer' }).fill(answer)
  await page.getByRole('button', { name: /Get feedback/ }).click()
}

/** Waits until the live feedback has a score. */
export async function waitForFeedback(page: Page) {
  await expect(page.getByRole('region', { name: 'Feedback' }).getByRole('status')).toHaveText(
    /Feedback ready/,
    { timeout: 20_000 },
  )
}

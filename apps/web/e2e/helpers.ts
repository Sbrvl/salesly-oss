import { expect, type Page } from '@playwright/test'

/** An answer the mock LLM can quote: every sentence has at least three words. */
export const ANSWER =
  'I hear you, the price is a real concern for a clinic your size. ' +
  'Can I ask what you are comparing us against today? ' +
  'Clinics like yours usually save ten hours a week on scheduling, which pays for the licence within two months.'

/** Goes through onboarding as a guest with the mouse and lands on the first scenario. */
export async function startAsGuest(page: Page) {
  await page.goto('/onboarding')
  await page.getByText('Sales conversations').click()
  await page.getByRole('button', { name: /Continue/ }).click()
  await page.getByRole('textbox', { name: 'Your role, in one line' }).fill('Account executive')
  await page.getByRole('button', { name: /Continue/ }).click()
  await page
    .getByRole('textbox', { name: 'What do you sell?' })
    .fill('Scheduling software for dental clinics.')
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

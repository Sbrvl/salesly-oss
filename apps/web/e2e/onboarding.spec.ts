import { expect, test } from '@playwright/test'
import { startAsGuest } from './helpers'

test('a visitor onboards as a guest and lands on a first scenario', async ({ page }) => {
  await startAsGuest(page)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Your answer' })).toBeFocused()
})

test('onboarding works with the keyboard alone', async ({ page }) => {
  await page.goto('/onboarding')
  await expect(page.getByRole('heading', { name: 'What are you practising?' })).toBeFocused()
  await page.keyboard.press('1') // Sales conversations
  await expect(page.getByText('Good. You will start with objections')).toBeVisible()
  await page.keyboard.press('Enter')

  const role = page.getByRole('textbox', { name: 'Your role, in one line' })
  await expect(role).toBeFocused()
  await page.keyboard.type('Account executive')
  await page.keyboard.press('Enter')

  await expect(page.getByRole('textbox', { name: 'What do you sell?' })).toBeFocused()
  await page.keyboard.type('Scheduling software for dental clinics.')
  await page.keyboard.press('Enter')

  await expect(
    page.getByRole('heading', { name: 'How often do you want to practise?' }),
  ).toBeFocused()
  await page.keyboard.press('2') // 3 a week
  await expect(page.getByRole('radio', { name: /3 a week/ })).toBeChecked()
  await page.keyboard.press('Enter')

  await expect(page).toHaveURL(/\/practice\/[^/?]+\?first=1/, { timeout: 20_000 })
  await expect(page.getByRole('textbox', { name: 'Your answer' })).toBeFocused()
})

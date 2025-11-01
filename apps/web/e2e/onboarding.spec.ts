import { expect, test } from '@playwright/test'
import { PRODUCT, fillProduct, startAsGuest } from './helpers'

test('a visitor onboards as a guest and lands on a first scenario about their product', async ({
  page,
}) => {
  await startAsGuest(page)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Your answer' })).toBeFocused()
  // The scenario text is rendered by the database with the product from onboarding.
  const brief = page.locator('header').filter({ hasText: 'They just said' })
  await expect(brief).toContainText(PRODUCT.name)
  await expect(brief).not.toContainText('{product')
  await expect(page.getByText('On the line', { exact: true })).toBeVisible()
})

test('onboarding works with the keyboard alone', async ({ page }) => {
  await page.goto('/onboarding')
  await expect(page.getByRole('heading', { name: 'What do you sell?' })).toBeFocused()
  await page.keyboard.press('2') // AI
  await expect(page.getByRole('radio', { name: /^AI/ })).toBeChecked()
  await page.keyboard.press('6') // Cloud
  await expect(page.getByRole('radio', { name: /^Cloud/ })).toBeChecked()
  await page.keyboard.press('2')
  await expect(
    page.getByText('Your first call is with a buyer who has heard every AI pitch'),
  ).toBeVisible()
  await page.keyboard.press('Enter')

  const role = page.getByRole('textbox', { name: 'Your role, in one line' })
  await expect(role).toBeFocused()
  await page.keyboard.type('Sales engineer')
  await page.keyboard.press('Enter')

  await expect(page.getByRole('textbox', { name: 'Product name' })).toBeFocused()
  await page.keyboard.type(PRODUCT.name)
  await page.keyboard.press('Tab')
  await page.keyboard.type(PRODUCT.summary)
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

test('onboarding cannot be skipped', async ({ page }) => {
  // A guest session with no profile yet: every app page sends it back to onboarding.
  await page.goto('/login')
  await page.getByRole('button', { name: 'Continue as guest' }).click()
  await expect(page).toHaveURL(/\/onboarding/, { timeout: 20_000 })
  for (const path of ['/practice', '/history', '/progress', '/settings']) {
    await page.goto(path)
    await expect(page).toHaveURL(/\/onboarding/)
  }

  // Nor can a step: the product step needs both answers before Continue works.
  await page.getByRole('radio', { name: /^Data/ }).check({ force: true })
  await page.getByRole('button', { name: /Continue/ }).click()
  await page.getByRole('textbox', { name: 'Your role, in one line' }).fill('Founder')
  await page.getByRole('button', { name: /Continue/ }).click()
  await page.getByRole('textbox', { name: 'Product name' }).fill(PRODUCT.name)
  await expect(page.getByRole('button', { name: /Continue/ })).toBeDisabled()
  await page.goto('/onboarding?step=4')
  await expect(page.getByRole('heading', { name: 'Name the product you sell' })).toBeVisible()
  await fillProduct(page)
  await expect(page.getByRole('button', { name: /Continue/ })).toBeEnabled()
})

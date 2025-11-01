import { expect, test } from '@playwright/test'
import { PRODUCT, startAsGuest } from './helpers'

test('profile changes are saved and survive a reload', async ({ page }) => {
  await startAsGuest(page)
  await page.goto('/settings')
  const profile = page.getByRole('region', { name: 'Profile' })
  await profile.getByRole('textbox', { name: 'Display name' }).fill('Sam')
  await profile.getByRole('textbox', { name: 'Role' }).fill('Senior account executive')
  await profile.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText(/saved/i).first()).toBeVisible()

  await page.reload()
  await expect(profile.getByRole('textbox', { name: 'Display name' })).toHaveValue('Sam')
  await expect(profile.getByRole('textbox', { name: 'Role' })).toHaveValue(
    'Senior account executive',
  )
})

test('settings validate the product like onboarding does', async ({ page }) => {
  await startAsGuest(page)
  await page.goto('/settings')
  const profile = page.getByRole('region', { name: 'Profile' })
  const summary = profile.getByRole('textbox', { name: 'What it does, and for whom' })
  await expect(summary).toHaveValue(PRODUCT.summary)
  // Past the browser's own length check, the server's schema answers.
  await summary.evaluate((field) => field.removeAttribute('minlength'))
  await summary.fill('{Too short}')
  await profile.getByRole('button', { name: 'Save changes' }).click()
  await expect(
    profile.getByText(
      'Describe it in at least 10 characters. Braces and line breaks do not count.',
    ),
  ).toBeVisible()
  // The rejected edit stays on screen next to its message.
  await expect(summary).toHaveValue('{Too short}')
})

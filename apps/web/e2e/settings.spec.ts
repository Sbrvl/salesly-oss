import { expect, test } from '@playwright/test'
import { startAsGuest } from './helpers'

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

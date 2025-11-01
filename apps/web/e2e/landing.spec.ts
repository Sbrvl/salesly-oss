import { expect, test } from '@playwright/test'

test('the landing page renders and its call to action starts onboarding', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveTitle(/tech sales call/)
  await expect(
    page.getByRole('heading', {
      level: 1,
      name: /Practise the tech sales call before you’re on it/,
    }),
  ).toBeVisible()
  await page.getByRole('link', { name: 'Try one answer, no sign-up' }).first().click()
  await expect(page).toHaveURL(/\/onboarding(\?step=1)?$/)
  await expect(page.getByRole('heading', { name: 'What do you sell?' })).toBeVisible()
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

  test('the landing page fits the screen and onboarding opens', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    )
    expect(overflow).toBeLessThanOrEqual(0)
    await page.getByRole('link', { name: 'Try one answer, no sign-up' }).first().tap()
    await expect(page.getByRole('heading', { name: 'What do you sell?' })).toBeVisible()
  })
})

test.describe('in dark mode', () => {
  test.use({ colorScheme: 'dark' })

  test('the system preference switches the theme', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('html')).toHaveClass(/\bdark\b/)
    const background = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)
    const [r, g, b] = background.match(/\d+/g)!.map(Number)
    expect((r! + g! + b!) / 3).toBeLessThan(60)
  })
})

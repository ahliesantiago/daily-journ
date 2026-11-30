import { expect, test } from '@playwright/test'

test('shows the navigation that fits the screen', async ({ page, isMobile }) => {
  await page.goto('/')

  await expect(page.getByRole('navigation', { name: 'Bottom' })).toBeVisible({ visible: isMobile })
  await expect(page.getByRole('navigation', { name: 'Sidebar' })).toBeVisible({
    visible: !isMobile,
  })
})

test('reaches Planning from the Dashboard grid', async ({ page }) => {
  await page.goto('/')

  const grid = page.getByRole('navigation', { name: 'All pages' })
  await grid.getByRole('link', { name: 'Planning' }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'Planning' })).toBeVisible()
})

test('keeps dark mode after a reload', async ({ page }) => {
  await page.goto('/settings')
  await page.getByRole('button', { name: 'Dark' }).click()
  await page.reload()

  await expect(page.locator('html')).toHaveClass(/dark/)
})

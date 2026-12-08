import { expect, test } from '@playwright/test'
import { fakeDatabase, signIn } from './database'

test('rejects a wrong password', async ({ page }) => {
  await fakeDatabase(page)
  await page.goto('/')
  await page.getByLabel('Email or username').fill('user@example.com')
  await page.getByLabel('Password').fill('wrong-password')
  await page.getByRole('button', { name: 'Sign in' }).click()

  await expect(page.getByRole('alert')).toHaveText('Wrong email, username or password')
  await expect(page.getByRole('navigation')).toHaveCount(0)
})

test('shows the navigation that fits the screen', async ({ page, isMobile }) => {
  await signIn(page)

  await expect(page.getByRole('button', { name: 'Menu' })).toBeVisible({ visible: isMobile })
  await expect(page.getByRole('navigation', { name: 'Sidebar' })).toBeVisible({
    visible: !isMobile,
  })
})

test('changes page from the menu on phones', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'the sidebar takes its place')
  await signIn(page)

  await page.getByRole('button', { name: 'Menu' }).click()
  await page
    .getByRole('navigation', { name: 'Menu' })
    .getByRole('link', { name: 'Journal' })
    .click()

  await expect(page.getByRole('heading', { level: 1, name: 'Journal' })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Menu' })).toHaveCount(0)
})

test('reaches the Calendar from the Dashboard grid on phones', async ({ page, isMobile }) => {
  await signIn(page)

  const grid = page.getByRole('navigation', { name: 'All pages' })
  // Larger screens have the sidebar instead
  await expect(grid).toBeVisible({ visible: isMobile })
  if (!isMobile) return
  await grid.getByRole('link', { name: 'Calendar' }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'Calendar' })).toBeVisible()
})

test('stays signed in and keeps dark mode after a reload', async ({ page }) => {
  await signIn(page, '/settings')
  await page.getByRole('button', { name: 'Dark' }).click()
  await page.reload()

  await expect(page.locator('html')).toHaveClass(/dark/)
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible()
})

test('signs out', async ({ page }) => {
  await signIn(page, '/settings')
  await page.getByRole('button', { name: 'Sign out' }).click()

  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
})

test('keeps every filter on the Blocks page on the screen', async ({ page }) => {
  await signIn(page, '/blocks')

  for (const name of ['Latest', 'Unscheduled', 'Completed', 'Cancelled']) {
    const box = (await page.getByRole('button', { name, exact: true }).boundingBox())!
    expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width)
  }
})

test('fits the Habits page on the screen', async ({ page }) => {
  await signIn(page, '/habits')

  for (const name of ['By day', 'All habits', 'Statistics', 'New habit', 'Today']) {
    const box = (await page.getByRole('button', { name, exact: true }).boundingBox())!
    expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width)
  }
})

test('fits the Journal page on the screen', async ({ page }) => {
  await signIn(page, '/journal')

  for (const name of ['Day', 'List', 'Calendar', 'Previous day', 'Next day', 'Today']) {
    const box = (await page.getByRole('button', { name, exact: true }).first().boundingBox())!
    expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width)
  }
})

test('fits the Statistics page on the screen', async ({ page }) => {
  await signIn(page, '/statistics')

  for (const name of ['Overview', 'Blocks', 'Metrics', 'Notes', 'Week', 'Month', 'Year']) {
    const box = (await page.getByRole('button', { name, exact: true }).boundingBox())!
    expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width)
  }
  const width = await page.evaluate(() => document.documentElement.scrollWidth)
  expect(width).toBeLessThanOrEqual(page.viewportSize()!.width)
})

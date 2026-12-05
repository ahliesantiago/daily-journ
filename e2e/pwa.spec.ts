import { expect, test } from '@playwright/test'

test.use({ serviceWorkers: 'allow' })

test('can be installed', async ({ page, request }) => {
  await page.goto('/')
  const href = await page.locator('link[rel="manifest"]').getAttribute('href')
  const manifest = await (await request.get(href!)).json()

  expect(manifest).toMatchObject({ name: 'Daily Journ', display: 'standalone', start_url: '/' })
  for (const { src } of manifest.icons) {
    expect((await request.get(src)).headers()['content-type']).toBe('image/png')
  }
})

test('opens without a connection and says so', async ({ page, context }) => {
  await page.goto('/')
  // Waits until the app's files have been saved on the device
  await page.evaluate(() => navigator.serviceWorker.ready)
  await context.setOffline(true)
  await page.reload()

  await expect(page.getByRole('heading', { name: "You're offline" })).toBeVisible()
})

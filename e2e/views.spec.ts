import { expect, test, type Page } from '@playwright/test'
import { signIn } from './database'

const stamps = { created_at: '2026-01-01T00:00:00Z', updated_at: '', user_id: 'u' }
const headers = { 'access-control-allow-origin': '*' }

const block = (id: string, title: string, priority: string | null) => ({
  id,
  title,
  type_id: 't',
  description: '',
  priority_id: priority,
  habit_direction: null,
  start_date: '2026-12-07',
  end_date: null,
  start_time: null,
  end_time: null,
  time_zone: null,
  status: null,
  pane_position: null,
  parent_id: null,
  recurrence_kind: 'none',
  recurrence_rule: null,
  times_per_period: null,
  period: null,
  frequency_id: null,
  repeat_until: null,
  completion_kind: 'simple',
  goal_amount: null,
  goal_unit: null,
  block_tags: [],
  block_categories: [],
  block_goals: [],
  type: { name: 'Tasks', is_default: true },
  ...stamps,
})

test('moves a card to another column of the board', async ({ page, isMobile }) => {
  test.skip(isMobile, 'a touch screen moves cards by pressing and holding')
  const saved: { method: string; path: string; body: unknown }[] = []
  await signIn(page, '/blocks', { blocks: [block('a', 'Pay rent', 'none')], saved })
  await page.route('http://supabase.test/rest/v1/priorities**', (route) =>
    route.fulfill({
      headers,
      json: [
        { id: 'high', name: 'High', position: 1, is_none: false, ...stamps },
        { id: 'none', name: 'None', position: 2, is_none: true, ...stamps },
      ],
    }),
  )
  await page.route('http://supabase.test/rest/v1/types**', (route) =>
    route.fulfill({
      headers,
      json: [{ id: 't', name: 'Tasks', description: '', is_default: true, ...stamps }],
    }),
  )
  await page.reload()

  await page.getByRole('button', { name: 'Board', exact: true }).click()
  const card = page.getByRole('button', { name: /Pay rent/ })
  const high = page.getByRole('region', { name: 'High' })
  await expect(high).toBeVisible()
  const from = (await card.boundingBox())!
  const to = (await high.boundingBox())!

  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(to.x + to.width / 2, to.y + 40, { steps: 8 })
  await page.mouse.up()

  await expect.poll(() => saved.filter((item) => item.method === 'PATCH')).toHaveLength(1)
  expect(saved.find((item) => item.method === 'PATCH')!.body).toEqual({ priority_id: 'high' })
})

test('holds a block on the Blocks page to choose it, and deletes it from the bar', async ({
  page,
  isMobile,
}) => {
  const saved: { method: string; path: string; body: unknown }[] = []
  await signIn(page, '/blocks', { blocks: [block('a', 'Pay rent', 'none')], saved })
  const title = page.getByText('Pay rent', { exact: true })
  await expect(title).toBeVisible()

  if (isMobile) {
    // A finger resting on it for a moment
    await title.evaluate(async (element) => {
      const touch = new Touch({ identifier: 1, target: element, clientX: 40, clientY: 40 })
      const fire = (type: string) =>
        element.dispatchEvent(
          new TouchEvent(type, {
            bubbles: true,
            cancelable: true,
            touches: type === 'touchend' ? [] : [touch],
            changedTouches: [touch],
          }),
        )
      fire('touchstart')
      await new Promise((resolve) => setTimeout(resolve, 700))
      fire('touchend')
    })
  } else {
    await title.click({ modifiers: ['Shift'] })
  }

  await expect(page.getByText('1 chosen')).toBeVisible()
  // The buttons of the row wait until choosing is over
  await expect(page.getByRole('button', { name: 'Delete Pay rent' })).toHaveCount(0)

  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await page.getByRole('button', { name: 'Confirm delete' }).click()

  await expect.poll(() => saved.filter((item) => item.method === 'DELETE')).toHaveLength(1)
  await expect(page.getByRole('toolbar', { name: 'Chosen blocks' })).toHaveCount(0)
})

test('fits the Blocks page views on the screen', async ({ page }) => {
  await signIn(page, '/blocks')

  for (const name of ['List', 'Cards', 'Board', 'Matrix', 'Gantt', 'Timeline', 'Unorganized']) {
    const box = (await page.getByRole('button', { name, exact: true }).boundingBox())!
    expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width)
  }
})

/** What the app keeps on the device, or null for nothing */
const keptData = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<string | null>((resolve) => {
        const opening = indexedDB.open('keyval-store')
        opening.onsuccess = () => {
          const read = opening.result
            .transaction('keyval')
            .objectStore('keyval')
            .get('daily-journ-data')
          read.onsuccess = () => resolve((read.result as string | undefined) ?? null)
        }
      }),
  )

test('opens to the data kept from last time, and forgets it on signing out', async ({ page }) => {
  await signIn(page, '/blocks', { blocks: [block('a', 'Pay rent', 'none')] })
  await expect(page.getByText('Pay rent', { exact: true })).toBeVisible()
  // What loaded is written to the device a moment later. The clock is held still in these
  // tests, so it is moved on for that moment to pass
  await page.clock.setFixedTime(new Date(2026, 11, 3, 12, 0, 5))
  await expect.poll(() => keptData(page), { timeout: 5000 }).toContain('Pay rent')

  // The database doesn't answer for blocks any more, yet the list is there on opening again
  await page.route('http://supabase.test/rest/v1/blocks**', () => new Promise(() => {}))
  await page.reload()
  await expect(page.getByText('Pay rent', { exact: true })).toBeVisible()

  await page.goto('/settings')
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
  await expect.poll(() => keptData(page)).toBeNull()
})

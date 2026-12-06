import { expect, test } from '@playwright/test'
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

test('fits the Blocks page views on the screen', async ({ page }) => {
  await signIn(page, '/blocks')

  for (const name of ['List', 'Cards', 'Board', 'Matrix', 'Gantt', 'Timeline', 'Unorganized']) {
    const box = (await page.getByRole('button', { name, exact: true }).boundingBox())!
    expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width)
  }
})

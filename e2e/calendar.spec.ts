import { expect, test } from '@playwright/test'
import { signIn } from './database'

const day = '2026-12-07'

const row = (changes: Record<string, unknown>) => ({
  id: 'x',
  title: 'Block',
  type_id: 't',
  description: '',
  priority_id: null,
  habit_direction: null,
  start_date: day,
  end_date: day,
  start_time: null,
  end_time: null,
  time_zone: null,
  status: null,
  pane_position: null,
  recurrence_kind: 'none',
  recurrence_rule: null,
  times_per_period: null,
  period: null,
  frequency_id: null,
  repeat_until: null,
  completion_kind: 'simple',
  goal_amount: null,
  goal_unit: null,
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
  user_id: 'u',
  block_tags: [],
  block_categories: [],
  ...changes,
})

const blocks = [
  row({
    id: 'a',
    title: 'Dentist',
    start_time: '09:00:00',
    end_time: '10:30:00',
    time_zone: 'UTC',
  }),
  row({
    id: 'b',
    title: 'Call mum',
    start_time: '09:30:00',
    end_time: '10:00:00',
    time_zone: 'UTC',
  }),
  row({ id: 'c', title: 'Water plants' }),
  row({ id: 'd', title: 'Buy milk', start_date: null, end_date: null }),
]

test('lays out the day in a real browser', async ({ page, isMobile }, testInfo) => {
  await signIn(page, `/calendar?date=${day}`, { blocks })

  const dentist = page.getByRole('button', { name: /Dentist/ })
  const mum = page.getByRole('button', { name: /Call mum/ })
  await expect(dentist).toBeVisible()
  await expect(mum).toBeVisible()

  // Overlapping blocks share the width, with the same top edge only if they start together
  const [a, b] = [await dentist.boundingBox(), await mum.boundingBox()]
  expect(a!.x).toBeLessThan(b!.x)
  expect(a!.width).toBeCloseTo(b!.width, 0)
  expect(b!.y).toBeGreaterThan(a!.y)

  // No Fixed Schedule is above the hours on phones, and beside them on larger screens
  const unfixed = await page.getByRole('button', { name: /No Fixed Schedule/ }).boundingBox()
  const hours = await page.getByRole('region', { name: 'Hours' }).boundingBox()
  if (isMobile) expect(unfixed!.y + unfixed!.height).toBeLessThanOrEqual(hours!.y)
  else expect(unfixed!.x).toBeGreaterThanOrEqual(hours!.x + hours!.width)

  // Unscheduled sits under the hours on phones, and in the column on larger screens
  const unscheduled = await page.getByRole('button', { name: /Unscheduled/ }).boundingBox()
  if (isMobile) expect(unscheduled!.y).toBeGreaterThanOrEqual(hours!.y + hours!.height)
  else expect(unscheduled!.x).toBeGreaterThanOrEqual(hours!.x + hours!.width)

  await page.screenshot({ path: testInfo.outputPath('calendar.png'), fullPage: true })
})

test('opens a new block where the hours are clicked', async ({ page }) => {
  await signIn(page, `/calendar?date=${day}`, { blocks })
  await expect(page.getByRole('button', { name: /Dentist/ })).toBeVisible()

  await page.getByTestId('day-grid').click({ position: { x: 20, y: 14 * 56 + 5 } })

  const dialog = page.getByRole('dialog', { name: 'New block' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByLabel('Start')).toHaveValue(`${day}T14:00`)
  await expect(dialog.getByLabel('End')).toHaveValue(`${day}T14:30`)

  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
})

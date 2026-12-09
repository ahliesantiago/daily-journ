import { expect, test, type Locator, type Page } from '@playwright/test'
import { signIn, type FakeData } from './database'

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
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
  user_id: 'u',
  block_tags: [],
  block_categories: [],
  block_goals: [],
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

test('lays out the day in a real browser', async ({ page }, testInfo) => {
  await signIn(page, `/calendar?date=${day}`, { blocks })

  const dentist = page.getByRole('button', { name: /^Dentist/ })
  const mum = page.getByRole('button', { name: /^Call mum/ })
  await expect(dentist).toBeVisible()
  await expect(mum).toBeVisible()

  // Overlapping blocks share the width, with the same top edge only if they start together
  const [a, b] = [await dentist.boundingBox(), await mum.boundingBox()]
  expect(a!.x).toBeLessThan(b!.x)
  expect(a!.width).toBeCloseTo(b!.width, 0)
  expect(b!.y).toBeGreaterThan(a!.y)

  // The Unscheduled section sits closed under the hours, on phones and larger screens, and opens on
  // the day's blocks without a time
  const unscheduledSection = page.getByRole('button', { name: /^Unscheduled \(/ })
  await expect(unscheduledSection).toHaveAttribute('aria-expanded', 'false')
  const unfixed = await unscheduledSection.boundingBox()
  const hours = await page.getByRole('region', { name: 'Hours' }).boundingBox()
  expect(unfixed!.y).toBeGreaterThanOrEqual(hours!.y + hours!.height)
  await unscheduledSection.click()
  await expect(page.getByRole('tab', { name: /^No Fixed Time/ })).toHaveAttribute(
    'aria-selected',
    'true',
  )

  await page.screenshot({ path: testInfo.outputPath('calendar.png'), fullPage: true })
})

test('opens a new block where the hours are clicked', async ({ page }) => {
  await signIn(page, `/calendar?date=${day}`, { blocks })
  await expect(page.getByRole('button', { name: /^Dentist/ })).toBeVisible()

  await page.getByTestId('day-grid').click({ position: { x: 20, y: 14 * 56 + 5 } })

  const dialog = page.getByRole('dialog', { name: 'New block' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByLabel('Start date')).toHaveValue(day)
  await expect(dialog.getByLabel('Start time')).toHaveValue('14:00')
  await expect(dialog.getByLabel('End time')).toHaveValue('14:30')

  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
})

/** Drags with the mouse from the middle of a spot, by some pixels */
async function drag(page: Page, from: Locator, x: number, y: number) {
  // On today, the hours open near the current time, which can leave the block out of view
  await from.scrollIntoViewIfNeeded()
  const box = (await from.boundingBox())!
  const start = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(start.x + x / 2, start.y + y / 2, { steps: 5 })
  await page.mouse.move(start.x + x, start.y + y, { steps: 5 })
  await page.mouse.up()
  // The drag library ignores clicks for a moment after a drop, quicker than a person can click
  await page.waitForTimeout(100)
}

const hour = 56

test.describe('dragging', () => {
  // Phones drag by pressing and holding, which the mouse here doesn't stand in for
  test.skip(({ isMobile }) => isMobile, 'mouse dragging')

  async function openDay(page: Page, rows: ReturnType<typeof row>[]) {
    const saved: NonNullable<FakeData['saved']> = []
    await signIn(page, `/calendar?date=${day}`, { blocks: rows, saved })
    await expect(page.getByTestId('grid-block').first()).toBeVisible()
    return saved
  }

  const button = (page: Page, title: string) =>
    page.getByRole('button', { name: new RegExp(`^${title}`) })

  test('moves a block in quarter hours', async ({ page }) => {
    const saved = await openDay(page, [blocks[0]!])

    await drag(page, button(page, 'Dentist'), 0, hour + 3)

    await expect.poll(() => saved.length).toBe(1)
    expect(saved[0]).toMatchObject({
      method: 'PATCH',
      path: '/rest/v1/blocks',
      body: { start_time: '10:00', end_time: '11:30', end_date: day },
    })
    // A drag doesn't also open the block, or start a new one
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

  test('keeps a move waiting while a block is chosen, until it is saved', async ({ page }) => {
    const saved = await openDay(page, [blocks[0]!])
    await button(page, 'Dentist').click({ modifiers: ['Shift'] })
    await expect(page.getByText('1 chosen')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Save' })).toBeDisabled()

    await drag(page, button(page, 'Dentist'), 0, hour + 3)
    // It shows where it would go, and nothing is saved yet
    await expect(button(page, 'Dentist')).toContainText('10:00')
    await expect(page.getByRole('button', { name: 'Save' })).toBeEnabled()
    expect(saved).toHaveLength(0)

    // Moving it further carries on from there
    await drag(page, button(page, 'Dentist'), 0, hour + 3)
    await expect(button(page, 'Dentist')).toContainText('11:00')
    expect(saved).toHaveLength(0)

    await page.getByRole('button', { name: 'Save' }).click()
    await expect.poll(() => saved.length).toBe(1)
    expect(saved[0]).toMatchObject({
      method: 'PATCH',
      path: '/rest/v1/blocks',
      body: { start_time: '11:00', end_time: '12:30', end_date: day },
    })
    await expect(page.getByRole('toolbar', { name: 'Chosen blocks' })).toHaveCount(0)
  })

  test('lets another block be moved after one, and saves both together', async ({ page }) => {
    const later = row({
      id: 'e',
      title: 'Call mum',
      start_time: '14:00:00',
      end_time: '15:00:00',
      time_zone: 'UTC',
    })
    const saved = await openDay(page, [blocks[0]!, later])
    await button(page, 'Dentist').click({ modifiers: ['Shift'] })
    await drag(page, button(page, 'Dentist'), 0, hour + 3)
    await expect(button(page, 'Dentist')).toContainText('10:00')

    // Another block, one that is not chosen, can be moved while the first one waits
    await drag(page, button(page, 'Call mum'), 0, hour + 3)
    await expect(button(page, 'Call mum')).toContainText('3:00 PM')
    await expect(button(page, 'Dentist')).toContainText('10:00')
    await expect(page.getByText('1 chosen')).toBeVisible()
    expect(saved).toHaveLength(0)

    await page.getByRole('button', { name: 'Save' }).click()
    await expect.poll(() => saved.length).toBe(2)
    expect(saved.map(({ body }) => (body as { start_time: string }).start_time).sort()).toEqual([
      '10:00',
      '15:00',
    ])
  })

  test('puts a waiting move back on cancel', async ({ page }) => {
    const saved = await openDay(page, [blocks[0]!])
    await button(page, 'Dentist').click({ modifiers: ['Shift'] })
    await drag(page, button(page, 'Dentist'), 0, hour + 3)
    await expect(button(page, 'Dentist')).toContainText('10:00')

    await page.getByRole('button', { name: 'Cancel' }).click()

    await expect(button(page, 'Dentist')).toContainText('9:00')
    expect(saved).toHaveLength(0)
  })

  test('resizes a block from its bottom edge', async ({ page }) => {
    const saved = await openDay(page, [blocks[0]!])

    await drag(page, page.getByRole('button', { name: 'Resize “Dentist”' }), 0, hour / 2)

    await expect.poll(() => saved.length).toBe(1)
    expect(saved[0]!.body).toMatchObject({ start_time: '09:00', end_time: '11:00' })
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

  test('moves a block into another column', async ({ page }) => {
    const saved = await openDay(page, blocks.slice(0, 2))
    const width = (await page.getByTestId('day-grid').boundingBox())!.width

    await drag(page, button(page, 'Dentist'), width / 2, 0)

    await expect.poll(() => saved.length).toBe(1)
    expect(saved[0]!.body).toEqual({ pane_position: 1 })
  })

  test('asks which repeats to change', async ({ page }) => {
    const gym = row({
      id: 'r',
      title: 'Gym',
      start_date: '2026-12-01',
      end_date: '2026-12-01',
      start_time: '09:00:00',
      end_time: '10:00:00',
      time_zone: 'UTC',
      recurrence_kind: 'schedule',
      recurrence_rule: 'FREQ=DAILY',
      occurrences: [],
    })
    const saved = await openDay(page, [gym])

    await drag(page, button(page, 'Gym'), 0, hour)
    const question = page.getByRole('dialog', { name: 'Change repeating block' })
    await expect(question).toBeVisible()
    expect(saved).toHaveLength(0)
    await question.getByRole('button', { name: 'This and future' }).click()

    await expect.poll(() => saved.length).toBe(2)
    expect(saved).toMatchObject([
      { path: '/rest/v1/rpc/split_series', body: { target: 'r', from_day: day } },
      {
        path: '/rest/v1/rpc/change_series',
        body: { target: 'later-part', change_time: true, new_start: '10:00', new_end: '11:00' },
      },
    ])
  })

  test('puts a block back when the question is cancelled', async ({ page }) => {
    const gym = row({
      id: 'r',
      title: 'Gym',
      start_time: '09:00:00',
      end_time: '10:00:00',
      time_zone: 'UTC',
      recurrence_kind: 'schedule',
      recurrence_rule: 'FREQ=DAILY',
      occurrences: [],
    })
    const saved = await openDay(page, [gym])
    // Its place within the day, whatever the scroll position
    const box = page.getByTestId('grid-block')
    const place = () => box.evaluate((element: HTMLElement) => element.style.top)
    const before = await place()

    await drag(page, button(page, 'Gym'), 0, hour)
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click()

    await expect.poll(place).toBe(before)
    expect(saved).toHaveLength(0)
  })

  test('moves a block with the keyboard', async ({ page }) => {
    const saved = await openDay(page, [blocks[0]!])

    await button(page, 'Dentist').focus()
    await page.keyboard.press('Space')
    // Said to screen readers once the block is picked up, with its title
    await expect(page.getByText('Started moving Dentist')).toBeAttached()
    // The drag library starts listening for the arrows a moment later
    await page.waitForTimeout(100)
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Space')

    await expect.poll(() => saved.length).toBe(1)
    expect(saved[0]!.body).toMatchObject({ start_time: '09:30', end_time: '11:00' })
  })
})

test('completes a block from its check mark', async ({ page }) => {
  const saved: NonNullable<FakeData['saved']> = []
  await signIn(page, `/calendar?date=${day}`, { blocks, saved })

  await page.getByRole('button', { name: 'Complete “Dentist”' }).click()

  await expect.poll(() => saved.length).toBe(1)
  expect(saved[0]!.body).toEqual({ status: 'completed' })
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('draws sub-blocks inside their parent, collapsed until opened', async ({ page }, testInfo) => {
  const at = (start_time: string, end_time: string) => ({ start_time, end_time, time_zone: 'UTC' })
  await signIn(page, `/calendar?date=${day}`, {
    blocks: [
      row({ id: 'p', title: 'Routine', ...at('07:00:00', '09:00:00') }),
      row({ id: 'c', title: 'Stretch', parent_id: 'p', ...at('07:00:00', '07:30:00') }),
      row({ id: 'd', title: 'Breakfast', parent_id: 'p', ...at('08:00:00', '08:45:00') }),
      row({ id: 'm', title: 'Call mum', ...at('07:00:00', '07:45:00') }),
    ],
  })
  const expand = page.getByRole('button', { name: 'Expand sub-blocks of “Routine”' })
  await expect(expand).toBeVisible()
  await expect(page.getByRole('button', { name: /^Stretch/ })).toHaveCount(0)
  await page.screenshot({ path: testInfo.outputPath('collapsed.png') })

  await expand.click()
  // Opening a parent doesn't open the block, or start a new one
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const parent = (await page.getByRole('button', { name: /^Routine/ }).boundingBox())!
  const child = (await page.getByRole('button', { name: /^Stretch/ }).boundingBox())!
  expect(child.x).toBeGreaterThan(parent.x)
  expect(child.x + child.width).toBeLessThanOrEqual(parent.x + parent.width + 1)
  // The parent's title line stays clear of a sub-block that starts when it does
  expect(child.y - parent.y).toBeGreaterThanOrEqual(16)
  await page.screenshot({ path: testInfo.outputPath('expanded.png') })

  // Both stay clickable
  await page.getByRole('button', { name: /^Stretch/ }).click()
  await expect(page.getByRole('dialog').getByLabel('Title')).toHaveValue('Stretch')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: /^Routine/ }).click({ position: { x: 20, y: 60 } })
  await expect(page.getByRole('dialog').getByLabel('Title')).toHaveValue('Routine')

  // The choice is remembered
  await page.keyboard.press('Escape')
  await page.reload()
  await expect(page.getByRole('button', { name: /^Stretch/ })).toBeVisible()
})

test('takes sub-blocks along when their parent is dragged', async ({ page, isMobile }) => {
  test.skip(isMobile, 'mouse dragging')
  const at = (start_time: string, end_time: string) => ({ start_time, end_time, time_zone: 'UTC' })
  const saved: NonNullable<FakeData['saved']> = []
  await signIn(page, `/calendar?date=${day}`, {
    saved,
    blocks: [
      row({ id: 'p', title: 'Routine', ...at('07:00:00', '09:00:00') }),
      row({ id: 'c', title: 'Stretch', parent_id: 'p', ...at('08:00:00', '08:30:00') }),
    ],
  })
  await page.getByRole('button', { name: 'Expand sub-blocks of “Routine”' }).click()
  const child = page.getByRole('button', { name: /^Stretch/ })
  const before = (await child.boundingBox())!.y

  // Holds the drag halfway to see that the sub-block comes along
  const parent = (await page.getByRole('button', { name: /^Routine/ }).boundingBox())!
  await page.mouse.move(parent.x + 20, parent.y + 30)
  await page.mouse.down()
  await page.mouse.move(parent.x + 20, parent.y + 30 + hour, { steps: 8 })
  await expect.poll(async () => (await child.boundingBox())!.y - before).toBeCloseTo(hour, 0)
  await page.mouse.up()

  await expect.poll(() => saved.length).toBe(2)
  expect(saved.map((item) => item.body)).toMatchObject([
    { start_time: '08:00', end_time: '10:00' },
    { start_time: '09:00', end_time: '09:30' },
  ])
})

test('shows the month and the agenda in a real browser', async ({ page, isMobile }, testInfo) => {
  const at = (start_time: string, end_time: string) => ({ start_time, end_time, time_zone: 'UTC' })
  const month = [
    row({ id: 'a', title: 'Dentist appointment', ...at('09:00:00', '10:30:00') }),
    row({ id: 'b', title: 'Call mum', ...at('11:00:00', '11:30:00') }),
    row({ id: 'c', title: 'Water plants' }),
    row({ id: 'e', title: 'Lunch', ...at('12:00:00', '13:00:00') }),
    row({ id: 'd', title: 'Trip', start_date: '2026-12-10', end_date: '2026-12-11' }),
  ]
  await signIn(page, `/calendar?view=monthly&date=${day}`, { blocks: month })
  const grid = page.getByRole('list', { name: 'December 2026' })
  await expect(grid).toBeVisible()
  if (isMobile)
    await expect(page.getByRole('region', { name: 'Selected day' })).toContainText('Lunch')
  else await expect(grid.getByText('+1 more')).toBeVisible()

  // The grid fits the screen
  const box = (await grid.boundingBox())!
  expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width)
  await page.screenshot({ path: testInfo.outputPath('month.png'), fullPage: true })

  await page.getByRole('button', { name: 'Agenda' }).click()
  await expect(page.getByRole('list', { name: /December 7, 2026/ })).toContainText('Dentist')
  await expect(page.getByRole('button', { name: 'Agenda' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: 'Monthly' })).toHaveAttribute(
    'aria-pressed',
    'false',
  )
  // Lets the buttons finish changing color before the picture
  await page.waitForTimeout(300)
  await page.screenshot({ path: testInfo.outputPath('agenda.png'), fullPage: true })
})

test.describe('weekly view', () => {
  const at = (start_time: string, end_time: string) => ({ start_time, end_time, time_zone: 'UTC' })

  test('fits seven days on a large screen, and three on a phone', async ({
    page,
    isMobile,
  }, testInfo) => {
    await signIn(page, `/calendar?view=weekly&date=${day}`, {
      blocks: [
        row({ id: 'a', title: 'Dentist', ...at('09:00:00', '10:30:00') }),
        row({
          id: 'b',
          title: 'Review',
          start_date: '2026-12-09',
          end_date: '2026-12-09',
          ...at('10:00:00', '11:00:00'),
        }),
        row({ id: 'c', title: 'Water plants' }),
      ],
    })
    await expect(page.getByRole('button', { name: /^Dentist/ })).toBeVisible()

    const hours = (await page.getByRole('region', { name: 'Hours' }).boundingBox())!
    const monday = (await page.locator(`[data-day="${day}"]`).boundingBox())!
    const gutter = (await page.getByTestId('hour-labels').boundingBox())!.width
    const shown = (hours.width - gutter) / monday.width
    expect(shown).toBeCloseTo(isMobile ? 3 : 7, 0)
    // The page itself doesn't scroll sideways
    const wide = await page.evaluate(() => document.documentElement.scrollWidth)
    expect(wide).toBeLessThanOrEqual(page.viewportSize()!.width)
    await page.screenshot({ path: testInfo.outputPath('week.png') })
  })

  test('drags a block to another day and time', async ({ page, isMobile }) => {
    test.skip(isMobile, 'mouse dragging')
    const saved: NonNullable<FakeData['saved']> = []
    await signIn(page, `/calendar?view=weekly&date=${day}`, {
      saved,
      blocks: [row({ id: 'a', title: 'Dentist', ...at('09:00:00', '10:30:00') })],
    })
    const dentist = page.getByRole('button', { name: /^Dentist/ })
    await expect(dentist).toBeVisible()
    const width = (await page.locator(`[data-day="${day}"]`).boundingBox())!.width

    await drag(page, dentist, width * 2, hour)

    await expect.poll(() => saved.length).toBe(1)
    expect(saved[0]!.body).toEqual({
      start_date: '2026-12-09',
      start_time: '10:00',
      end_date: '2026-12-09',
      end_time: '11:30',
    })
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

  test('moves a weekly repeating block to another weekday', async ({ page, isMobile }) => {
    test.skip(isMobile, 'mouse dragging')
    const saved: NonNullable<FakeData['saved']> = []
    await signIn(page, `/calendar?view=weekly&date=${day}`, {
      saved,
      blocks: [
        row({
          id: 'r',
          title: 'Gym',
          ...at('09:00:00', '10:00:00'),
          recurrence_kind: 'schedule',
          recurrence_rule: 'FREQ=WEEKLY;BYDAY=MO',
          occurrences: [],
        }),
      ],
    })
    const gym = page.getByRole('button', { name: /^Gym/ })
    await expect(gym).toBeVisible()
    const width = (await page.locator(`[data-day="${day}"]`).boundingBox())!.width

    await drag(page, gym, width, 0)
    // While the question waits, the block shows on the day it was dropped
    await expect(page.locator('[data-day="2026-12-08"]').getByText('Gym')).toBeAttached()
    await page.getByRole('dialog').getByRole('button', { name: 'All' }).click()

    await expect.poll(() => saved.length).toBe(1)
    expect(saved[0]).toMatchObject({
      path: '/rest/v1/rpc/shift_series',
      body: { target: 'r', new_rule: 'FREQ=WEEKLY;BYDAY=TU', day_shift: 1, moved_weekday: 1 },
    })
  })
})

test.describe('planning on the Daily view', () => {
  const rows = [
    row({ id: 'm', title: 'Buy milk', start_date: null, end_date: null }),
    row({
      id: 'a',
      title: 'Dentist',
      start_time: '09:00:00',
      end_time: '10:00:00',
      time_zone: 'UTC',
    }),
  ]

  test('drags a block from the list onto the day', async ({ page, isMobile }, testInfo) => {
    test.skip(isMobile, 'phones tap to place')
    const saved: NonNullable<FakeData['saved']> = []
    await signIn(page, `/calendar?date=${day}`, { blocks: rows, saved })
    // The To Plan tab of the Unscheduled section under the hours has the list
    await page.getByRole('button', { name: /^Unscheduled \(/ }).click()
    await page.getByRole('tab', { name: 'To Plan (1)' }).click()
    const item = page.getByRole('list', { name: 'Available blocks' }).getByRole('listitem')
    await expect(item).toContainText('Buy milk')
    await expect(page.getByRole('button', { name: /^Dentist/ })).toBeVisible()
    await page.screenshot({ path: testInfo.outputPath('planning.png') })

    // 9:00 is at the top of the hours. Drops two hours below it
    const nine = (await page.getByRole('button', { name: /^Dentist/ }).boundingBox())!
    const grid = page.getByTestId('day-grid')
    const box = (await grid.boundingBox())!
    await item.dragTo(grid, { targetPosition: { x: 40, y: nine.y - box.y + 2 * 56 + 3 } })

    await expect.poll(() => saved.length).toBe(1)
    expect(saved[0]!.body).toMatchObject({
      start_date: day,
      start_time: '11:00',
      end_time: '11:30',
    })
  })

  test('places a block by tapping it, then a time', async ({ page }, testInfo) => {
    const saved: NonNullable<FakeData['saved']> = []
    await signIn(page, `/calendar?date=${day}`, { blocks: rows, saved })
    await page.getByRole('button', { name: /^Unscheduled \(/ }).click()
    await page.getByRole('tab', { name: 'To Plan (1)' }).click()
    await expect(page.getByRole('list', { name: 'Available blocks' })).toBeVisible()
    await page.screenshot({ path: testInfo.outputPath('blocks-section.png'), fullPage: true })
    await page.getByRole('button', { name: /^Buy milk/ }).click()
    await expect(page.getByRole('status', { name: 'Placing' })).toContainText('Buy milk')

    // Over the Dentist block, which lets the tap through while placing
    await page
      .getByRole('button', { name: /^Dentist/ })
      .click({ force: true, position: { x: 30, y: 10 } })

    await expect.poll(() => saved.length).toBe(1)
    expect(saved[0]!.body).toMatchObject({ start_date: day, start_time: '09:00' })
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })
})

test('keeps the calendar controls on single rows, and gives the hours most of the screen', async ({
  page,
}, testInfo) => {
  await signIn(page, `/calendar?date=${day}`, { blocks })
  await expect(page.getByRole('button', { name: /^Dentist/ })).toBeVisible()

  const topOf = async (name: string) => {
    const button = page.getByRole('button', { name, exact: true })
    // A view just switched to may still be arriving
    await expect(button).toBeVisible()
    return (await button.boundingBox())!
  }
  const sameRow = async (names: string[]) => {
    const boxes = await Promise.all(names.map(topOf))
    for (const box of boxes) {
      expect(Math.abs(box.y + box.height / 2 - (boxes[0]!.y + boxes[0]!.height / 2))).toBeLessThan(
        4,
      )
      expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width)
    }
  }
  await sameRow(['Daily', 'Weekly', 'Monthly', 'Agenda'])
  await sameRow(['Previous day', 'Next day', 'Today', 'Apply template', 'New block'])
  // Measured once they are on the screen, which can take a moment while the day loads
  await expect(page.getByLabel('Go to date')).toBeVisible()
  const date = (await page.getByLabel('Go to date').boundingBox())!
  const previous = await topOf('Previous day')
  expect(Math.abs(date.y - previous.y)).toBeLessThan(4)

  await expect(page.getByRole('region', { name: 'Hours' })).toBeVisible()
  const hours = (await page.getByRole('region', { name: 'Hours' }).boundingBox())!
  expect(hours.height).toBeGreaterThan(page.viewportSize()!.height * 0.5)
  // The hours end on the screen, even with the Unscheduled section under them
  expect(hours.y + hours.height).toBeLessThanOrEqual(page.viewportSize()!.height)
  // The page itself doesn't scroll sideways
  const wide = await page.evaluate(() => document.documentElement.scrollWidth)
  expect(wide).toBeLessThanOrEqual(page.viewportSize()!.width)
  await page.screenshot({ path: testInfo.outputPath('compact.png') })

  for (const view of ['Weekly', 'Monthly', 'Agenda']) {
    await page.getByRole('button', { name: view, exact: true }).click()
    await sameRow(['Today', 'New block'])
    const width = await page.evaluate(() => document.documentElement.scrollWidth)
    expect(width).toBeLessThanOrEqual(page.viewportSize()!.width)
  }
})

test('puts all calendar navigation in one row on large windows', async ({
  page,
  isMobile,
}, testInfo) => {
  test.skip(isMobile, 'phones have rows of their own')
  await signIn(page, `/calendar?date=${day}`, { blocks })
  await expect(page.getByRole('button', { name: /^Dentist/ })).toBeVisible()
  const height = () => page.viewportSize()!.height

  async function oneRow(names: string[]) {
    const boxes: { x: number; y: number; width: number; height: number }[] = []
    for (const name of names) {
      boxes.push((await page.getByRole('button', { name, exact: true }).boundingBox())!)
    }
    boxes.push((await page.getByRole('heading', { level: 2 }).first().boundingBox())!)
    const middle = (box: (typeof boxes)[number]) => box.y + box.height / 2
    for (const box of boxes) expect(Math.abs(middle(box) - middle(boxes[0]!))).toBeLessThan(6)
  }
  /** The page doesn't scroll: the hours do, within the window */
  const fits = async () => {
    const size = await page.evaluate(() => [
      document.documentElement.scrollWidth,
      document.documentElement.scrollHeight,
    ])
    expect(size[0]).toBeLessThanOrEqual(page.viewportSize()!.width)
    expect(size[1]).toBeLessThanOrEqual(height())
  }

  for (const width of [1280, 1440]) {
    await page.setViewportSize({ width, height: 720 })
    await page.getByRole('button', { name: 'Daily', exact: true }).click()
    await oneRow(['Daily', 'Agenda', 'Previous day', 'Today', 'Apply template', 'New block'])
    const hours = (await page.getByRole('region', { name: 'Hours' }).boundingBox())!
    // The hours take the window, but for the Unscheduled section under them
    const unfixed = (await page.getByRole('button', { name: /^Unscheduled \(/ }).boundingBox())!
    expect(unfixed.y).toBeGreaterThan(hours.y + hours.height)
    expect(hours.height).toBeGreaterThan(height() * 0.6)
    await fits()
    await page.screenshot({ path: testInfo.outputPath(`daily-${width}.png`) })

    await page.getByRole('button', { name: 'Weekly', exact: true }).click()
    await oneRow(['Weekly', 'Previous week', 'Today', 'New block'])
    await expect(page.getByRole('region', { name: 'Hours' })).toBeVisible()
    // Unscheduled starts at the left, under the week
    const week = (await page.getByRole('region', { name: 'Hours' }).boundingBox())!
    const waiting = (await page.getByRole('button', { name: /^Unscheduled/ }).boundingBox())!
    expect(waiting.x - week.x).toBeLessThan(4)
    await fits()
    await page.screenshot({ path: testInfo.outputPath(`weekly-${width}.png`) })

    await page.getByRole('button', { name: 'Monthly', exact: true }).click()
    await oneRow(['Monthly', 'Previous month', 'Today', 'New block'])
  }

  // A narrower window wraps the row instead of pushing anything off it
  await page.setViewportSize({ width: 900, height: 700 })
  await page.getByRole('button', { name: 'Daily', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Hours' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Apply template' })).toBeVisible()
  const width = await page.evaluate(() => document.documentElement.scrollWidth)
  expect(width).toBeLessThanOrEqual(900)
  await page.screenshot({ path: testInfo.outputPath('daily-900.png') })
})

test('keeps the Daily view with its To Plan list open within a large window', async ({
  page,
  isMobile,
}, testInfo) => {
  test.skip(isMobile, 'phones scroll the page')
  await signIn(page, `/calendar?date=${day}`, { blocks })
  await expect(page.getByRole('button', { name: /^Dentist/ })).toBeVisible()
  await page.getByRole('button', { name: /^Unscheduled \(/ }).click()
  await page.getByRole('tab', { name: /^To Plan \(/ }).click()
  await expect(page.getByRole('list', { name: 'Available blocks' })).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('blocks-open.png') })
  // The page itself doesn't scroll: the hours do
  const height = await page.evaluate(() => document.documentElement.scrollHeight)
  expect(height).toBeLessThanOrEqual(page.viewportSize()!.height)
  // With both sections open under them, the hours keep a good part of a short window
  const hours = (await page.getByRole('region', { name: 'Hours' }).boundingBox())!
  expect(hours.height).toBeGreaterThan(page.viewportSize()!.height * 0.4)
})

test('keeps the Weekly view within the screen, like the Daily view', async ({ page }, testInfo) => {
  await signIn(page, `/calendar?view=weekly&date=${day}`, { blocks })
  await expect(page.getByRole('region', { name: 'Hours' })).toBeVisible()
  await expect(page.getByTestId('day-grid').first()).toBeVisible()

  // The page itself doesn't scroll: the hours do, inside it
  const size = await page.evaluate(() => [
    document.documentElement.scrollHeight,
    document.documentElement.scrollWidth,
  ])
  expect(size[0]).toBeLessThanOrEqual(page.viewportSize()!.height)
  expect(size[1]).toBeLessThanOrEqual(page.viewportSize()!.width)
  // Unscheduled is under the hours
  const hours = (await page.getByRole('region', { name: 'Hours' }).boundingBox())!
  const waiting = (await page.getByRole('button', { name: /^Unscheduled/ }).boundingBox())!
  expect(waiting.y).toBeGreaterThanOrEqual(hours.y + hours.height)
  await page.screenshot({ path: testInfo.outputPath('weekly.png') })
})

test.describe('swiping', () => {
  /** A finger drawn across the page from one point to another */
  async function swipe(page: Page, from: number, to: number) {
    // The hours are replaced while a new day loads
    await expect(page.getByTestId('day-grid')).toBeVisible()
    await page.evaluate(
      ([x1, x2]) => {
        const target = document.querySelector('[data-testid=day-grid]')!
        const point = (x: number) => new Touch({ identifier: 1, target, clientX: x, clientY: 300 })
        const fire = (type: string, x: number) =>
          target.dispatchEvent(
            new TouchEvent(type, {
              bubbles: true,
              touches: type === 'touchend' ? [] : [point(x)],
              changedTouches: [point(x)],
            }),
          )
        fire('touchstart', x1!)
        fire('touchmove', (x1! + x2!) / 2)
        fire('touchend', x2!)
      },
      [from, to],
    )
  }

  test('moves to the next and previous day', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'swiping is for touch screens')
    await signIn(page, '/calendar?view=daily&date=2026-12-07')
    await expect(page.getByTestId('day-grid')).toBeVisible()

    await swipe(page, 300, 100)
    await expect(page).toHaveURL(/date=2026-12-08/)
    await swipe(page, 100, 300)
    await expect(page).toHaveURL(/date=2026-12-07/)
    await swipe(page, 100, 300)
    await expect(page).toHaveURL(/date=2026-12-06/)
  })
})

test.describe('holding a block', () => {
  test('chooses it, keeps its move waiting, and saves with the check', async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, 'holding is for touch screens')
    const saved: NonNullable<FakeData['saved']> = []
    await signIn(page, `/calendar?date=${day}`, { blocks: [blocks[0]!], saved })
    const dentist = page.getByRole('button', { name: /^Dentist/ })
    await expect(dentist).toBeVisible()
    const box = (await dentist.boundingBox())!

    // A finger held still for a moment, then moved down an hour
    await dentist.evaluate(
      async (element, { x, y, down }) => {
        const touch = (dy: number) =>
          new Touch({ identifier: 1, target: element, clientX: x, clientY: y + dy })
        const fire = (type: string, dy: number) =>
          element.dispatchEvent(
            new TouchEvent(type, {
              bubbles: true,
              cancelable: true,
              touches: type === 'touchend' ? [] : [touch(dy)],
              changedTouches: [touch(dy)],
            }),
          )
        const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
        fire('touchstart', 0)
        await wait(400)
        fire('touchmove', down / 2)
        await wait(50)
        fire('touchmove', down)
        await wait(50)
        fire('touchend', down)
      },
      { x: box.x + box.width / 2, y: box.y + box.height / 2, down: 59 },
    )

    await expect(page.getByText('1 chosen')).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(dentist).toContainText('10:00')
    expect(saved).toHaveLength(0)

    // The drag library ignores clicks for a moment after a drop
    await page.waitForTimeout(150)
    await page.getByRole('button', { name: 'Save' }).click()
    await expect.poll(() => saved.length).toBe(1)
    expect(saved[0]!.body).toMatchObject({ start_time: '10:00', end_time: '11:30' })
  })
})

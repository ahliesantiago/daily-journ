import { fireEvent, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { addDays, addMonths, longDay, monthDay, monthTitle, toDay } from '@/calendar/dates'
import type { Metric } from '@/data/templates'
import { account, metricsData, settingsData, templatesData, testSettings } from '../test/mockData'
import { lightDevice, renderApp, session } from '../test/renderApp'
import { describe as describeValue, spreadOf, strength, summarize } from './shading'

vi.mock('@/data/account', async () => (await import('../test/mockData')).account)
vi.mock('@/data/supabase', async () => (await import('../test/mockData')).database)
vi.mock('@/data/templates', async () => (await import('../test/mockData')).templatesData)
vi.mock('@/data/settings', async () => (await import('../test/mockData')).settingsData)
vi.mock('@/data/metrics', async () => (await import('../test/mockData')).metricsData)

const today = toDay(new Date())
const yesterday = addDays(today, -1)
const metric = (id: string, name: string, kind: string, changes: object = {}) =>
  ({
    id,
    name,
    kind,
    rating_max: null,
    unit: null,
    icon: '',
    color: null,
    is_default: false,
    ...changes,
  }) as Metric
const headache = metric('h', 'Headache', 'rating', { rating_max: 5, color: 'orange' })
const water = metric('w', 'Water', 'number', { unit: 'glasses', color: 'blue' })
const period = metric('p', 'Period', 'yes_no', { color: 'red' })
const feeling = metric('f', 'Feeling', 'choice', {
  options: [
    { id: 1, label: 'Happy', color: 'amber' },
    { id: 2, label: 'Sad', color: 'blue' },
    { id: 3, label: 'Bored', color: 'gray', removed: true },
  ],
})
const entry = (metricId: string, day: string, value: number, note = '') => ({
  metric_id: metricId,
  logged_on: day,
  value,
  note,
  updated_at: '2026-01-01T00:00:00Z',
})

describe('Shading a metric', () => {
  it('goes from faint for the lowest rating to full for the highest', () => {
    const none = { low: 0, high: 0 }
    expect(strength(headache, 1, none)).toBe(0.25)
    expect(strength(headache, 3, none)).toBeCloseTo(0.625)
    expect(strength(headache, 5, none)).toBe(1)
  })

  it('shades numbers against the smallest and largest in view', () => {
    const spread = spreadOf([entry('w', today, 2), entry('w', yesterday, 10)] as never)
    expect(spread).toEqual({ low: 2, high: 10 })
    expect(strength(water, 2, spread)).toBe(0.25)
    expect(strength(water, 10, spread)).toBe(1)
    // One value alone is shown in full
    expect(strength(water, 4, { low: 4, high: 4 })).toBe(1)
  })

  it('fills a Yes and leaves a No as an outline', () => {
    const none = { low: 0, high: 0 }
    expect(strength(period, 1, none)).toBe(1)
    expect(strength(period, 0, none)).toBe(0)
  })

  it('sums up a month', () => {
    expect(summarize(headache, [])).toBe('0 days logged')
    expect(summarize(headache, [entry('h', today, 2), entry('h', yesterday, 3)] as never)).toBe(
      '2 days logged · average 2.5 of 5',
    )
    expect(summarize(water, [entry('w', today, 8)] as never)).toBe(
      '1 day logged · average 8 glasses',
    )
    expect(summarize(period, [entry('p', today, 1), entry('p', yesterday, 0)] as never)).toBe(
      '2 days logged · 1 yes',
    )
    expect(describeValue(period, 0)).toBe('No')
  })

  it('names a choice, and sums it up by the option chosen most', () => {
    expect(strength(feeling, 2, { low: 0, high: 0 })).toBe(1)
    expect(describeValue(feeling, 2)).toBe('Sad')
    expect(describeValue(feeling, 3)).toBe('Removed option')
    expect(
      summarize(feeling, [
        entry('f', today, 2),
        entry('f', yesterday, 2),
        entry('f', addDays(today, -2), 1),
        entry('f', addDays(today, -3), 3),
      ] as never),
    ).toBe('4 days logged · mostly Sad')
  })
})

describe('Metrics page', () => {
  const { metricEntries } = metricsData

  beforeEach(() => {
    vi.resetAllMocks()
    vi.stubGlobal('matchMedia', lightDevice)
    account.watchSession.mockImplementation((onChange) => {
      onChange(session)
      return () => {}
    })
    account.getProfile.mockResolvedValue({ name: 'Sam', username: 'sam' })
    settingsData.getSettings.mockResolvedValue(testSettings)
    templatesData.metrics.list.mockResolvedValue([headache, water, period])
    metricEntries.between.mockResolvedValue([
      entry('h', today, 4, 'After lunch'),
      entry('p', yesterday, 1),
    ])
    metricEntries.listForDay.mockResolvedValue([])
    metricEntries.save.mockResolvedValue(undefined)
    metricEntries.remove.mockResolvedValue(undefined)
  })

  it('shows each metric as its last week, summed up', async () => {
    renderApp('/metrics')
    const card = within(await screen.findByRole('listitem', { name: 'Headache' }))

    const week = within(card.getByRole('group', { name: 'Last 7 days' }))
    expect(week.getAllByRole('button')).toHaveLength(7)
    expect(week.getByRole('button', { name: `${monthDay(today)}: 4 of 5` })).toBeInTheDocument()
    expect(
      week.getByRole('button', { name: `${monthDay(yesterday)}: not logged` }),
    ).toBeInTheDocument()
    expect(card.getByText('1 of 7 days · average 4 of 5')).toBeInTheDocument()
    // The month is a tap away, not on the card
    expect(card.queryByRole('button', { name: 'Previous month' })).not.toBeInTheDocument()

    const period = within(screen.getByRole('listitem', { name: 'Period' }))
    expect(
      within(period.getByRole('group', { name: 'Last 7 days' })).getByRole('button', {
        name: `${monthDay(yesterday)}: Yes`,
      }),
    ).toBeInTheDocument()
  })

  it('logs a past day from a small window', async () => {
    renderApp('/metrics')
    const card = within(await screen.findByRole('listitem', { name: 'Water' }))
    fireEvent.click(
      within(card.getByRole('group', { name: 'Last 7 days' })).getByRole('button', {
        name: `${monthDay(yesterday)}: not logged`,
      }),
    )

    const dialog = within(await screen.findByRole('dialog', { name: longDay(yesterday) }))
    expect(metricEntries.listForDay).toHaveBeenCalledWith(yesterday)
    fireEvent.change(await dialog.findByLabelText('Water value'), { target: { value: '6' } })
    fireEvent.click(dialog.getByRole('button', { name: 'Save' }))
    await vi.waitFor(() => expect(metricEntries.save).toHaveBeenCalledWith('w', yesterday, 6, ''))
  })

  it('opens the month from a tap on the card, and pages back, but not past this month', async () => {
    renderApp('/metrics')
    fireEvent.click(await screen.findByRole('listitem', { name: 'Headache' }))

    const dialog = within(await screen.findByRole('dialog', { name: 'Headache' }))
    expect(dialog.getByRole('heading', { name: monthTitle(today) })).toBeInTheDocument()
    expect(await dialog.findByText('1 day logged · average 4 of 5')).toBeInTheDocument()
    expect(dialog.getByRole('button', { name: 'Next month' })).toBeDisabled()

    fireEvent.click(dialog.getByRole('button', { name: 'Previous month' }))
    expect(
      dialog.getByRole('heading', { name: monthTitle(addMonths(today, -1)) }),
    ).toBeInTheDocument()
    expect(dialog.getByRole('button', { name: 'Next month' })).toBeEnabled()
  })

  it('logs a day from the month, and goes back to it', async () => {
    renderApp('/metrics')
    fireEvent.click(await screen.findByRole('button', { name: 'Water: open the month' }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Water' }))
    fireEvent.click(
      within(dialog.getByRole('group', { name: monthTitle(today) })).getByRole('button', {
        name: `${monthDay(today)}: not logged`,
      }),
    )

    expect(dialog.getByRole('heading', { name: longDay(today) })).toBeInTheDocument()
    fireEvent.change(await dialog.findByLabelText('Water value'), { target: { value: '8' } })
    fireEvent.click(dialog.getByRole('button', { name: 'Save' }))
    await vi.waitFor(() => expect(metricEntries.save).toHaveBeenCalledWith('w', today, 8, ''))

    fireEvent.click(dialog.getByRole('button', { name: 'Back to the month' }))
    expect(dialog.getByRole('heading', { name: monthTitle(today) })).toBeInTheDocument()
  })

  it("colors a choice by option, with a key of the month's days", async () => {
    templatesData.metrics.list.mockResolvedValue([feeling])
    metricEntries.between.mockResolvedValue([entry('f', today, 1), entry('f', yesterday, 3)])
    renderApp('/metrics')
    const card = within(await screen.findByRole('listitem', { name: 'Feeling' }))

    const week = within(card.getByRole('group', { name: 'Last 7 days' }))
    expect(week.getByRole('button', { name: `${monthDay(today)}: Happy` })).toBeInTheDocument()
    expect(
      week.getByRole('button', { name: `${monthDay(yesterday)}: Removed option` }),
    ).toBeInTheDocument()
    expect(card.getByText('2 of 7 days · mostly Happy')).toBeInTheDocument()

    fireEvent.click(card.getByRole('button', { name: 'Feeling: open the month' }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Feeling' }))
    const key = within(dialog.getByRole('list', { name: 'Feeling options' }))
    await vi.waitFor(() =>
      expect(key.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
        'Happy1',
        'Sad0',
      ]),
    )
  })

  it('points to Templates when there are no metrics', async () => {
    templatesData.metrics.list.mockResolvedValue([])
    renderApp('/metrics')
    const hint = await screen.findByText(/No metrics yet/)
    expect(within(hint).getByRole('link', { name: 'Templates' })).toHaveAttribute(
      'href',
      '/templates/metrics',
    )
  })
})

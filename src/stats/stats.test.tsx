import { fireEvent, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { addDays, toDay } from '@/calendar/dates'
import {
  account,
  blocksData,
  metricsData,
  settingsData,
  templatesData,
  testSettings,
} from '../test/mockData'
import { lightDevice, renderApp, session } from '../test/renderApp'

vi.mock('@/data/account', async () => (await import('../test/mockData')).account)
vi.mock('@/data/supabase', async () => (await import('../test/mockData')).database)
vi.mock('@/data/templates', async () => (await import('../test/mockData')).templatesData)
vi.mock('@/data/settings', async () => (await import('../test/mockData')).settingsData)
vi.mock('@/data/metrics', async () => (await import('../test/mockData')).metricsData)
vi.mock('@/data/blocks', async () => {
  const mocks = await import('../test/mockData')
  return { blocks: mocks.blocksData, relations: mocks.relationsData }
})

const today = toDay(new Date())
const ago = (days: number) => addDays(today, -days)
const stamps = { created_at: '', updated_at: '', user_id: 'u' }

const row = (day: string, status: string | null, extra: object = {}) => ({
  occurs_on: day,
  occurs_at: '00:00:00',
  added: false,
  removed: false,
  status,
  moved_to: null,
  rating: null,
  rating_of: null,
  rating_note: '',
  ...extra,
})

const block = (changes: object) => ({
  id: 'b',
  title: 'Stretch',
  type_id: 'habits',
  habit_direction: 'positive',
  start_date: ago(9),
  end_date: null,
  start_time: null,
  end_time: null,
  status: null,
  pane_position: null,
  recurrence_kind: 'schedule',
  recurrence_rule: 'FREQ=DAILY',
  repeat_until: null,
  completion_kind: 'simple',
  goal_amount: null,
  goal_unit: null,
  times_per_period: null,
  period: null,
  frequency_id: null,
  category_ids: ['health'],
  tag_ids: [],
  rating: null,
  rating_of: null,
  rating_note: '',
  auto_completes: false,
  parent_id: null,
  // Done for the last three days before today, and missed the six before them
  occurrences: [1, 2, 3].map((days) => row(ago(days), 'completed')),
  ...stamps,
  ...changes,
})

const mood = {
  id: 'm',
  name: 'Mood',
  kind: 'rating',
  rating_max: 5,
  unit: null,
  icon: 'smile',
  is_default: true,
  ...stamps,
}

describe('Statistics', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    // The Backlog under the Daily view
    blocksData.listOverdue.mockResolvedValue([])
    blocksData.listForRange.mockResolvedValue([])
    localStorage.clear()
    vi.stubGlobal('matchMedia', lightDevice)
    account.watchSession.mockImplementation((onChange) => {
      onChange(session)
      return () => {}
    })
    account.getProfile.mockResolvedValue({ name: 'Sam', username: 'sam' })
    settingsData.getSettings.mockResolvedValue(testSettings)
    for (const list of ['tags', 'priorities', 'frequencies'] as const) {
      templatesData[list].list.mockResolvedValue([])
    }
    templatesData.types.list.mockResolvedValue([
      { id: 'habits', name: 'Habits', description: '', is_default: true, ...stamps },
    ])
    templatesData.categories.list.mockResolvedValue([
      { id: 'health', name: 'Health', color: 'green', ...stamps },
      { id: 'work', name: 'Work', color: 'blue', ...stamps },
    ])
    templatesData.metrics.list.mockResolvedValue([mood])
    blocksData.listForStats.mockResolvedValue([block({})])
    blocksData.listProgress.mockResolvedValue([])
    blocksData.earliest.mockResolvedValue(ago(30))
    metricsData.metricEntries.between.mockResolvedValue([
      { metric_id: 'm', logged_on: ago(2), value: 4, note: 'Calm day' },
      { metric_id: 'm', logged_on: ago(1), value: 2, note: '' },
    ])
  })

  async function open(tab = 'overview') {
    renderApp(`/statistics?range=month&tab=${tab}&date=${today}`)
    await screen.findByRole('group', { name: 'Show' })
  }

  it('works out the rate from what was done, counting untouched days as missed', async () => {
    await open()

    // Three of the nine days since it began, and today still open
    expect(await screen.findByText('Completion rate', { selector: 'p' })).toBeInTheDocument()
    const tile = screen.getByText('Completion rate', { selector: 'p' }).closest('div')!
    expect(within(tile).getByText(/^\d+%$/)).toBeInTheDocument()
    expect(within(tile).getByText(/^3 of \d+ times$/)).toBeInTheDocument()
  })

  it('has a table with the same figures behind each chart', async () => {
    await open()

    const figure = within(await screen.findByRole('region', { name: 'Completion rate' }))
    fireEvent.click(figure.getByRole('button', { name: 'Show table' }))

    expect(figure.getByRole('table')).toBeInTheDocument()
    expect(figure.getByRole('button', { name: 'Show chart' })).toBeInTheDocument()
  })

  it('charts a metric, and lists the notes left on it', async () => {
    await open('metrics')
    expect(await screen.findByRole('img', { name: 'Mood over time' })).toBeInTheDocument()
    expect(screen.getByText('Average')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Notes' }))
    const notes = within(await screen.findByRole('list', { name: 'Notes' }))
    expect(notes.getByText('Calm day')).toBeInTheDocument()
  })

  it('counts the days of each option a choice offers', async () => {
    templatesData.metrics.list.mockResolvedValue([
      {
        ...mood,
        id: 'f',
        name: 'Feeling',
        kind: 'choice',
        rating_max: null,
        options: [
          { id: 1, label: 'Happy', color: 'amber' },
          { id: 2, label: 'Sad', color: 'blue' },
          { id: 3, label: 'Bored', color: 'gray', removed: true },
        ],
      },
    ])
    metricsData.metricEntries.between.mockResolvedValue([
      { metric_id: 'f', logged_on: ago(3), value: 1, note: '' },
      { metric_id: 'f', logged_on: ago(2), value: 1, note: 'Sunny' },
      { metric_id: 'f', logged_on: ago(1), value: 3, note: '' },
    ])
    await open('metrics')

    const bars = within(await screen.findByRole('list', { name: 'Feeling, by option' }))
    expect(bars.getByText('Happy')).toBeInTheDocument()
    expect(bars.getByText('2 days')).toBeInTheDocument()
    expect(bars.queryByText('Sad')).not.toBeInTheDocument()
    expect(screen.getByText('Most often')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Notes' }))
    const notes = within(await screen.findByRole('list', { name: 'Notes' }))
    expect(notes.getByText(/Happy/)).toBeInTheDocument()
  })

  it('moves back by the range, and asks for the earliest block for all time', async () => {
    await open()

    fireEvent.click(screen.getByRole('button', { name: 'Earlier' }))
    await vi.waitFor(() => expect(blocksData.listForStats.mock.calls.length).toBeGreaterThan(1))

    fireEvent.click(screen.getByRole('button', { name: 'All time' }))
    await vi.waitFor(() => expect(blocksData.earliest).toHaveBeenCalled())
    expect(await screen.findByText('All time', { selector: 'span' })).toBeInTheDocument()
  })
})

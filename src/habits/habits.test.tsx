import { fireEvent, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  account,
  blocksData,
  metricsData,
  relationsData,
  settingsData,
  suggestionsData,
  templatesData,
  testSettings,
} from '../test/mockData'
import { lightDevice, renderApp, session } from '../test/renderApp'
import { toDay } from '@/calendar/dates'

vi.mock('@/data/account', async () => (await import('../test/mockData')).account)
vi.mock('@/data/supabase', async () => (await import('../test/mockData')).database)
vi.mock('@/data/templates', async () => (await import('../test/mockData')).templatesData)
vi.mock('@/data/settings', async () => (await import('../test/mockData')).settingsData)
vi.mock('@/data/suggestions', async () => (await import('../test/mockData')).suggestionsData)
vi.mock('@/data/metrics', async () => (await import('../test/mockData')).metricsData)
vi.mock('@/data/blocks', async () => {
  const mocks = await import('../test/mockData')
  return { blocks: mocks.blocksData, relations: mocks.relationsData }
})

const today = toDay(new Date())
const stamps = { created_at: '', updated_at: '', user_id: 'u' }
const habit = (id: string, title: string, changes: object = {}) => ({
  id,
  title,
  type_id: 'habits',
  description: '',
  priority_id: null,
  habit_direction: 'positive',
  start_date: null,
  end_date: null,
  start_time: null,
  end_time: null,
  time_zone: null,
  status: null,
  pane_position: null,
  parent_id: null,
  parent_rule: 'all',
  tag_ids: [],
  category_ids: [],
  recurrence_kind: 'schedule',
  recurrence_rule: 'FREQ=DAILY',
  repeat_until: null,
  times_per_period: null,
  period: null,
  frequency_id: null,
  completion_kind: 'simple',
  goal_amount: null,
  goal_unit: null,
  occurrences: [],
  ...stamps,
  ...changes,
})
const daily = { start_date: '2026-01-01', end_date: '2026-01-01' }

const skincare = habit('s', 'Skincare', daily)
const cleanse = habit('c', 'Cleanse', { ...daily, parent_id: 's' })
const sunscreen = habit('u', 'Sunscreen', { ...daily, parent_id: 's' })
const reading = habit('r', 'Reading', {
  ...daily,
  completion_kind: 'goal',
  goal_amount: 10,
  goal_unit: 'minutes',
})
const smoking = habit('m', 'Smoking', {
  ...daily,
  habit_direction: 'negative',
  completion_kind: 'goal',
  goal_amount: 2,
  goal_unit: 'times',
})
const all = [skincare, cleanse, sunscreen, reading, smoking]
const slot = { on: today, at: '00:00' }

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))

async function open() {
  renderApp('/habits')
  await screen.findByRole('navigation', { name: 'Sidebar' })
  return within(await screen.findByRole('list', { name: 'Habits' }))
}

describe('Habits', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    // The Backlog under the Daily view
    blocksData.listOverdue.mockResolvedValue([])
    blocksData.listForRange.mockResolvedValue([])
    blocksData.listFloating.mockResolvedValue([])
    localStorage.clear()
    vi.stubGlobal('matchMedia', lightDevice)
    account.watchSession.mockImplementation((onChange) => {
      onChange(session)
      return () => {}
    })
    account.getProfile.mockResolvedValue({ name: 'Sam', username: 'sam' })
    settingsData.getSettings.mockResolvedValue(testSettings)
    suggestionsData.listTitles.mockResolvedValue([])
    suggestionsData.listHidden.mockResolvedValue([])
    templatesData.types.list.mockResolvedValue([
      { id: 'habits', name: 'Habits', description: '', is_default: true, ...stamps },
    ])
    templatesData.priorities.list.mockResolvedValue([])
    templatesData.tags.list.mockResolvedValue([])
    templatesData.categories.list.mockResolvedValue([])
    templatesData.frequencies.list.mockResolvedValue([])
    blocksData.list.mockResolvedValue([])
    blocksData.listByType.mockResolvedValue(all)
    blocksData.listSubBlocks.mockResolvedValue([cleanse, sunscreen])
    blocksData.listProgress.mockResolvedValue([
      { block_id: 'r', logged_on: today, amount: 4 },
      { block_id: 'm', logged_on: today, amount: 3 },
    ])
    blocksData.directory.mockResolvedValue(
      all.map(({ id, title, type_id, parent_id, recurrence_kind, status }) => ({
        id,
        title,
        type_id,
        parent_id,
        recurrence_kind,
        status,
      })),
    )
    blocksData.get.mockImplementation(async (id: string) => all.find((item) => item.id === id))
    relationsData.list.mockResolvedValue([])
    blocksData.addProgress.mockResolvedValue(5)
    blocksData.setProgress.mockImplementation(async (_id, _day, amount: number) => amount)
    blocksData.saveOccurrence.mockResolvedValue(undefined)
    blocksData.patch.mockResolvedValue(undefined)
  })

  it('lists the habits of the day, with sub-habits under their parent', async () => {
    const list = await open()

    expect(blocksData.listByType).toHaveBeenCalledWith('habits', today)
    const subs = within(list.getByRole('list', { name: 'Sub-habits of Skincare' }))
    expect(subs.getByText('Cleanse')).toBeInTheDocument()
    expect(list.getByText(/0\/2 sub-habits, all needed/)).toBeInTheDocument()
  })

  it('shows counts against goals and limits', async () => {
    const list = await open()

    expect(await list.findByText('4 of 10 minutes today')).toBeInTheDocument()
    expect(list.getByText(/3 times today, limit 2 · over the limit/)).toBeInTheDocument()
    // A habit to kick is counted, not completed
    expect(list.queryByRole('button', { name: 'Complete “Smoking”' })).toBeNull()
  })

  it('adds to a count', async () => {
    await open()

    click('Add 1 to “Smoking”')

    await vi.waitFor(() => expect(blocksData.addProgress).toHaveBeenCalledWith('m', today, 1))
    // Counting a habit to kick never completes it
    expect(blocksData.saveOccurrence).not.toHaveBeenCalled()
  })

  it('completes a habit when its goal is reached', async () => {
    await open()
    const amount = screen.getByLabelText('Amount for “Reading” on this day')

    fireEvent.change(amount, { target: { value: '10' } })
    fireEvent.submit(amount.closest('form')!)

    await vi.waitFor(() =>
      expect(blocksData.saveOccurrence).toHaveBeenCalledWith('r', slot, { status: 'completed' }),
    )
    expect(blocksData.setProgress).toHaveBeenCalledWith('r', today, 10)
  })

  it('takes the completion back when the amount drops below the goal', async () => {
    const done = {
      ...reading,
      occurrences: [{ occurs_on: today, occurs_at: '00:00:00', status: 'completed' }],
    }
    blocksData.listByType.mockResolvedValue([done])
    // Read again before it is updated
    blocksData.get.mockResolvedValue(done)
    blocksData.addProgress.mockResolvedValue(9)
    await open()

    click('Take 1 from “Reading”')

    await vi.waitFor(() =>
      expect(blocksData.saveOccurrence).toHaveBeenCalledWith('r', slot, { status: null }),
    )
  })

  /** Stretching, done at each of the times given */
  const stretching = (...times: string[]) =>
    habit('st', 'Stretch', {
      ...daily,
      occurrences: times.map((at) => ({
        occurs_on: today,
        occurs_at: at,
        added: true,
        start_time: at,
        status: 'completed',
      })),
    })

  it('shows how many times a habit was done, once it is more than once', async () => {
    blocksData.listByType.mockResolvedValue([stretching('09:00:00', '13:00:00', '17:00:00')])
    const list = await open()

    expect(await list.findByText('3/1')).toBeInTheDocument()
    expect(list.getByRole('button', { name: 'Complete “Stretch”' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('takes back every instance when unticked, without changing a count', async () => {
    const twice = stretching('09:00:00', '17:00:00')
    blocksData.listByType.mockResolvedValue([twice])
    blocksData.get.mockResolvedValue(twice)
    const list = await open()

    fireEvent.click(await list.findByRole('button', { name: 'Complete “Stretch”' }))

    for (const at of ['09:00:00', '17:00:00']) {
      await vi.waitFor(() =>
        expect(blocksData.saveOccurrence).toHaveBeenCalledWith(
          'st',
          { on: today, at },
          { status: null },
        ),
      )
    }
    expect(blocksData.addProgress).not.toHaveBeenCalled()
  })

  it('rejects an amount that is not a number', async () => {
    await open()

    fireEvent.submit(screen.getByLabelText('Amount for “Reading” on this day').closest('form')!)

    expect(await screen.findByRole('alert')).toHaveTextContent('Enter a number of 0 or more')
    expect(blocksData.setProgress).not.toHaveBeenCalled()
  })

  /** The family as read again after sub-habits are completed */
  const completed = (block: typeof cleanse) => ({
    ...block,
    occurrences: [{ occurs_on: today, occurs_at: '00:00:00', status: 'completed' }],
  })

  it('completes the parent once all its sub-habits are done', async () => {
    blocksData.listSubBlocks.mockResolvedValue([completed(cleanse), completed(sunscreen)])
    await open()

    click('Complete “Sunscreen”')

    await vi.waitFor(() =>
      expect(blocksData.saveOccurrence).toHaveBeenCalledWith('s', slot, { status: 'completed' }),
    )
  })

  it('leaves the parent while one is missing, unless any one is enough', async () => {
    blocksData.listSubBlocks.mockResolvedValue([completed(cleanse), sunscreen])
    await open()

    click('Complete “Cleanse”')

    await vi.waitFor(() => expect(blocksData.listSubBlocks).toHaveBeenCalled())
    await vi.waitFor(() => expect(blocksData.listByType.mock.calls.length).toBeGreaterThan(1))
    expect(blocksData.saveOccurrence).not.toHaveBeenCalledWith('s', slot, { status: 'completed' })
  })

  it('lets any one sub-habit complete the parent when that is its rule', async () => {
    blocksData.get.mockResolvedValue({ ...skincare, parent_rule: 'any' })
    blocksData.listSubBlocks.mockResolvedValue([completed(cleanse), sunscreen])
    await open()

    click('Complete “Cleanse”')

    await vi.waitFor(() =>
      expect(blocksData.saveOccurrence).toHaveBeenCalledWith('s', slot, { status: 'completed' }),
    )
  })

  it('sets the rule from the parent’s dialog', async () => {
    const list = await open()

    fireEvent.click(list.getByRole('button', { name: 'Skincare' }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Edit block' }))
    const rule = await dialog.findByLabelText('This habit completes when')
    fireEvent.change(rule, { target: { value: 'any' } })

    await vi.waitFor(() =>
      expect(blocksData.patch).toHaveBeenCalledWith('s', { parent_rule: 'any' }),
    )
  })

  it('has the counter in the dialog too', async () => {
    const list = await open()

    fireEvent.click(list.getByRole('button', { name: 'Reading' }))

    const dialog = within(await screen.findByRole('dialog', { name: 'Edit block' }))
    const progress = within(dialog.getByRole('region', { name: 'Progress' }))
    expect(await progress.findByText('4 of 10 minutes today')).toBeInTheDocument()
  })

  it('shows when a habit is planned, and lists the ones with times first', async () => {
    const morning = habit('mo', 'Meditate', {
      ...daily,
      start_time: '07:00:00',
      end_time: '07:30:00',
      time_zone: 'UTC',
    })
    blocksData.listByType.mockResolvedValue([reading, morning])
    const list = await open()

    const rows = list.getAllByRole('listitem').map((item) => item.textContent ?? '')
    expect(rows[0]).toMatch(/Meditate.*7:00.*–.*7:30/)
    expect(rows[1]).toMatch(/Reading/)
  })

  it('moves between days', async () => {
    await open()

    fireEvent.change(screen.getByLabelText('Habits on'), { target: { value: '2026-12-25' } })

    await vi.waitFor(() =>
      expect(blocksData.listByType).toHaveBeenCalledWith('habits', '2026-12-25'),
    )
  })

  describe('all habits', () => {
    async function showAll() {
      await open()
      click('All habits')
      return within(await screen.findByRole('list', { name: 'All habits' }))
    }

    it('lists each habit once, as it is now, leaving out ones of a single day', async () => {
      const reused = { ...reading, id: 'now', title: 'Meditate', recurrence_kind: 'general' }
      blocksData.listByType.mockResolvedValue([
        reused,
        { ...reused, id: 'before', title: 'Meditate at night', replaced_by: 'now' },
        { ...reused, id: 'once', title: 'Just today', recurrence_kind: 'none' },
      ])
      renderApp('/habits')
      await screen.findByRole('navigation', { name: 'Sidebar' })
      fireEvent.click(await screen.findByRole('button', { name: 'All habits' }))

      const list = within(await screen.findByRole('list', { name: 'All habits' }))
      expect(list.getByText('Meditate')).toBeInTheDocument()
      expect(list.queryByText('Meditate at night')).not.toBeInTheDocument()
      expect(list.queryByText('Just today')).not.toBeInTheDocument()
    })

    it('can change and delete a habit from there', async () => {
      blocksData.listByType.mockResolvedValue([{ ...reading, recurrence_kind: 'general' }])
      const list = await showAll()

      expect(list.getByRole('button', { name: 'Edit Reading' })).toBeInTheDocument()
      expect(list.getByRole('button', { name: 'Delete Reading' })).toBeInTheDocument()
    })
  })

  it('starts a new habit as one', async () => {
    await open()

    click('New habit')

    const form = within(screen.getByRole('region', { name: 'Add a habit' }))
    expect(form.getByLabelText('Type')).toHaveValue('habits')
    expect(form.getByLabelText('Repeats')).toHaveValue('general')
  })

  describe('statistics', () => {
    const ago = (days: number) => {
      const date = new Date()
      date.setDate(date.getDate() - days)
      return toDay(date)
    }
    const done = (days: number) => ({
      occurs_on: ago(days),
      occurs_at: '00:00:00',
      added: false,
      removed: false,
      status: 'completed',
      moved_to: null,
      rating: null,
      rating_of: null,
      rating_note: '',
    })

    beforeEach(() => {
      templatesData.metrics.list.mockResolvedValue([])
      metricsData.metricEntries.between.mockResolvedValue([])
      blocksData.listForStats.mockResolvedValue([
        habit('s', 'Stretch', {
          start_date: ago(9),
          end_date: ago(9),
          auto_completes: false,
          rating: null,
          rating_of: null,
          rating_note: '',
          occurrences: [1, 2, 3].map(done),
        }),
      ])
      blocksData.earliest.mockResolvedValue(ago(30))
    })

    async function openStatistics() {
      renderApp('/habits')
      await screen.findByRole('navigation', { name: 'Sidebar' })
      fireEvent.click(await screen.findByRole('button', { name: 'Statistics' }))
    }

    it('lists habits with their streaks, and opens one’s days', async () => {
      await openStatistics()

      const list = within(await screen.findByRole('list', { name: 'Habits by completion rate' }))
      fireEvent.click(list.getByRole('button', { name: /Stretch/ }))

      expect(await screen.findByText('Current streak')).toBeInTheDocument()
      expect(screen.getByText('Best streak')).toBeInTheDocument()
      expect(screen.getByRole('img', { name: 'Stretch, day by day' })).toBeInTheDocument()
    })

    it('moves between ranges, and leaves out habits the category doesn’t include', async () => {
      templatesData.categories.list.mockResolvedValue([
        { id: 'work', name: 'Work', color: 'blue', ...stamps },
      ])
      await openStatistics()
      await screen.findByRole('list', { name: 'Habits by completion rate' })

      fireEvent.click(screen.getByRole('button', { name: 'Earlier' }))
      await vi.waitFor(() => expect(blocksData.listForStats.mock.calls.length).toBeGreaterThan(1))
      fireEvent.change(await screen.findByLabelText('Category'), { target: { value: 'work' } })

      expect(await screen.findByText('No habits to show for these filters.')).toBeInTheDocument()
    })

    it('has no New habit button of its own', async () => {
      await openStatistics()
      await screen.findByRole('list', { name: 'Habits by completion rate' })

      expect(screen.queryByRole('button', { name: 'New habit' })).not.toBeInTheDocument()
    })
  })
})

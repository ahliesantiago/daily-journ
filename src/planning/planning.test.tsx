import { fireEvent, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  account,
  blocksData,
  relationsData,
  settingsData,
  suggestionsData,
  templatesData,
  testSettings,
} from '../test/mockData'
import { lightDevice, renderApp, session } from '../test/renderApp'

vi.mock('@/data/account', async () => (await import('../test/mockData')).account)
vi.mock('@/data/supabase', async () => (await import('../test/mockData')).database)
vi.mock('@/data/templates', async () => (await import('../test/mockData')).templatesData)
vi.mock('@/data/settings', async () => (await import('../test/mockData')).settingsData)
vi.mock('@/data/suggestions', async () => (await import('../test/mockData')).suggestionsData)
vi.mock('@/data/blocks', async () => {
  const mocks = await import('../test/mockData')
  return { blocks: mocks.blocksData, relations: mocks.relationsData }
})

const day = '2026-12-07'
const stamps = { created_at: '', updated_at: '', user_id: 'u' }
const block = (id: string, title: string, changes: object = {}) => ({
  id,
  title,
  type_id: 'tasks',
  description: '',
  priority_id: null,
  habit_direction: null,
  start_date: null,
  end_date: null,
  start_time: null,
  end_time: null,
  time_zone: null,
  status: null,
  pane_position: null,
  parent_id: null,
  tag_ids: [],
  category_ids: [],
  recurrence_kind: 'none',
  recurrence_rule: null,
  repeat_until: null,
  times_per_period: null,
  period: null,
  frequency_id: null,
  completion_kind: 'simple',
  goal_amount: null,
  goal_unit: null,
  ...stamps,
  ...changes,
})

const milk = block('milk', 'Buy milk')
const water = block('water', 'Drink water', {
  type_id: 'habits',
  recurrence_kind: 'per_period',
  times_per_period: 8,
  period: 'day',
})
const gym = block('gym', 'Gym', {
  start_date: day,
  end_date: day,
  start_time: '09:00:00',
  end_time: '10:00:00',
  time_zone: 'UTC',
  recurrence_kind: 'schedule',
  recurrence_rule: 'FREQ=WEEKLY;BYDAY=MO',
  occurrences: [],
})

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))

/** The Unscheduled section under the hours */
const unscheduledSection = () => screen.findByRole('button', { name: /^Unscheduled \(/ })

async function openDay() {
  renderApp(`/calendar?view=daily&date=${day}`)
  await screen.findByTestId('day-grid')
}

const tapTime = (hour: number) =>
  fireEvent.click(screen.getByTestId('day-grid'), { clientY: hour * 56 })

/** Taps a time on the Daily view, and chooses to link an existing block there */
async function linkAt(hour: number) {
  await openDay()
  tapTime(hour)
  const dialog = within(await screen.findByRole('dialog', { name: 'New block' }))
  fireEvent.click(dialog.getByRole('button', { name: 'Link to an existing block' }))
  return within(await screen.findByRole('list', { name: 'Existing blocks' }))
}

const choose = (list: Awaited<ReturnType<typeof linkAt>>, title: string) =>
  fireEvent.click(list.getByRole('button', { name: new RegExp(`^${title}`) }))

describe('Putting existing blocks on a day', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    // The Backlog under the Daily view
    blocksData.listOverdue.mockResolvedValue([])
    blocksData.listForRange.mockResolvedValue([])
    blocksData.listFloating.mockResolvedValue([])
    localStorage.clear()
    vi.stubGlobal('matchMedia', lightDevice)
    // Today is the day the tests look at
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(`${day}T08:00:00`))
    account.watchSession.mockImplementation((onChange) => {
      onChange(session)
      return () => {}
    })
    account.getProfile.mockResolvedValue({ name: 'Sam', username: 'sam' })
    settingsData.getSettings.mockResolvedValue(testSettings)
    suggestionsData.listTitles.mockResolvedValue([])
    suggestionsData.listHidden.mockResolvedValue([])
    const type = (id: string, name: string) => ({
      id,
      name,
      description: '',
      is_default: true,
      ...stamps,
    })
    templatesData.types.list.mockResolvedValue([type('tasks', 'Tasks'), type('habits', 'Habits')])
    templatesData.priorities.list.mockResolvedValue([])
    templatesData.tags.list.mockResolvedValue([])
    templatesData.categories.list.mockResolvedValue([])
    templatesData.frequencies.list.mockResolvedValue([])
    blocksData.listPlannable.mockResolvedValue([milk, water, gym])
    blocksData.listForDay.mockResolvedValue([gym])
    blocksData.list.mockResolvedValue([])
    blocksData.listSubBlocks.mockResolvedValue([])
    blocksData.directory.mockResolvedValue([])
    relationsData.list.mockResolvedValue([])
    for (const save of [blocksData.patch, blocksData.addInstance, blocksData.saveOccurrence]) {
      save.mockResolvedValue(undefined)
    }
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('from a time tapped on the calendar', () => {
    it('lists repeating blocks and blocks waiting for a date', async () => {
      const done = block('done', 'Old job', { status: 'completed' })
      const ended = block('ended', 'Old class', { ...gym, id: 'ended', repeat_until: '2026-12-01' })
      blocksData.listPlannable.mockResolvedValue([milk, water, gym, done, ended])
      const list = await linkAt(14)

      expect(list.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
        'Buy milkTasks · No date',
        'Drink waterHabits · 8 times per day',
        'GymTasks · Every week on Mon',
      ])
      expect(blocksData.listPlannable).toHaveBeenCalledWith('habits')

      fireEvent.change(screen.getByLabelText('Search blocks'), { target: { value: 'wat' } })
      expect(list.getAllByRole('listitem')).toHaveLength(1)
    })

    it('gives a block waiting for a date the time tapped', async () => {
      choose(await linkAt(14), 'Buy milk')

      await vi.waitFor(() =>
        expect(blocksData.patch).toHaveBeenCalledWith(
          'milk',
          expect.objectContaining({ start_date: day, start_time: '14:00', end_time: '14:30' }),
        ),
      )
      await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    })

    it('adds another instance of a repeating block', async () => {
      choose(await linkAt(10), 'Drink water')

      await vi.waitFor(() =>
        expect(blocksData.addInstance).toHaveBeenCalledWith('water', day, '10:00', null),
      )
    })

    it('goes back to the new block form', async () => {
      await linkAt(10)
      click('Back to new block')

      expect(screen.getByLabelText('Title')).toBeInTheDocument()
    })

    it('is not offered from the New block button, which has no time of its own', async () => {
      await openDay()
      click('New block')
      await screen.findByRole('dialog', { name: 'New block' })

      expect(screen.queryByRole('button', { name: 'Link to an existing block' })).toBeNull()
    })
  })

  describe('a repeating block already on the day', () => {
    async function placeGym() {
      choose(await linkAt(18), 'Gym')
      return within(await screen.findByRole('dialog', { name: 'Already on this day' }))
    }

    it('can be moved', async () => {
      const dialog = await placeGym()

      fireEvent.click(dialog.getByRole('button', { name: 'Move that one here' }))

      await vi.waitFor(() =>
        expect(blocksData.saveOccurrence).toHaveBeenCalledWith(
          'gym',
          { on: day, at: '00:00' },
          { start_time: '18:00', duration_minutes: 60 },
        ),
      )
      expect(blocksData.addInstance).not.toHaveBeenCalled()
    })

    it('can be added again', async () => {
      const dialog = await placeGym()

      fireEvent.click(dialog.getByRole('button', { name: 'Add another' }))

      await vi.waitFor(() =>
        expect(blocksData.addInstance).toHaveBeenCalledWith('gym', day, '18:00', 60),
      )
      expect(blocksData.saveOccurrence).not.toHaveBeenCalled()
    })

    it('can be left alone', async () => {
      const dialog = await placeGym()

      fireEvent.click(dialog.getByRole('button', { name: 'Cancel' }))

      expect(blocksData.addInstance).not.toHaveBeenCalled()
      expect(blocksData.saveOccurrence).not.toHaveBeenCalled()
    })
  })

  describe('from the Blocks list', () => {
    beforeEach(() => {
      blocksData.list.mockResolvedValue([
        milk,
        water,
        block('dated', 'Dentist', { start_date: day }),
      ])
    })

    async function menuOf(title: string) {
      renderApp('/blocks')
      await screen.findByText('Dentist')
      fireEvent.click(screen.getByRole('button', { name: `Add ${title} to a day` }))
      return within(screen.getByRole('menu'))
    }

    it('adds a block to today in one tap', async () => {
      const menu = await menuOf('Buy milk')

      fireEvent.click(menu.getByRole('menuitem', { name: 'Add to today' }))

      await vi.waitFor(() =>
        expect(blocksData.patch).toHaveBeenCalledWith(
          'milk',
          expect.objectContaining({ start_date: day, start_time: null }),
        ),
      )
      expect(await menu.findByRole('status')).toHaveTextContent('Added to today.')
    })

    it('adds a habit to another day and time', async () => {
      const menu = await menuOf('Drink water')

      fireEvent.click(menu.getByRole('menuitem', { name: 'Other day…' }))
      const dialog = within(await screen.findByRole('dialog', { name: 'Add to a day' }))
      fireEvent.change(dialog.getByLabelText('Date'), { target: { value: '2026-12-09' } })
      fireEvent.change(dialog.getByLabelText(/^Time/), { target: { value: '07:30' } })
      fireEvent.click(dialog.getByRole('button', { name: 'Add' }))

      await vi.waitFor(() =>
        expect(blocksData.addInstance).toHaveBeenCalledWith('water', '2026-12-09', '07:30', null),
      )
      await vi.waitFor(() =>
        expect(screen.queryByRole('dialog', { name: 'Add to a day' })).not.toBeInTheDocument(),
      )
    })

    it('is only offered on blocks that can go on a day', async () => {
      renderApp('/blocks')
      await screen.findByText('Dentist')

      expect(screen.getByRole('button', { name: 'Add Buy milk to a day' })).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Add Dentist to a day' })).toBeNull()
    })
  })

  it('removes an added instance from the day', async () => {
    blocksData.removeInstance.mockResolvedValue(undefined)
    blocksData.listForDay.mockResolvedValue([
      {
        ...water,
        occurrences: [
          {
            occurs_on: day,
            occurs_at: '00:00:01',
            added: true,
            moved_to: null,
            status: null,
            start_time: null,
            duration_minutes: null,
            pane_position: null,
          },
        ],
      },
    ])
    await openDay()
    fireEvent.click(await unscheduledSection())

    const unfixed = within(await screen.findByRole('list', { name: 'To Plan' }))
    fireEvent.click(unfixed.getByRole('button', { name: /^Drink water/ }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Edit block' }))
    fireEvent.click(dialog.getByRole('button', { name: 'Remove from this day' }))

    await vi.waitFor(() =>
      expect(blocksData.removeInstance).toHaveBeenCalledWith('water', {
        on: day,
        at: '00:00:01',
        hourly: false,
        added: true,
      }),
    )
  })

  it('starts closed under the hours, with To Plan and Backlog', async () => {
    await openDay()
    const header = await unscheduledSection()
    expect(header).toHaveAttribute('aria-expanded', 'false')
    const hours = screen.getByRole('region', { name: 'Hours' })
    expect(hours.compareDocumentPosition(header) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

    fireEvent.click(header)
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'To Plan (0)',
      'Backlog (0)',
    ])
    expect(screen.getByRole('tab', { name: /^To Plan/ })).toHaveAttribute('aria-selected', 'true')

    fireEvent.click(header)
    expect(screen.queryByRole('tab')).not.toBeInTheDocument()
  })
})

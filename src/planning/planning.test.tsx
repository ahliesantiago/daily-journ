import { createEvent, fireEvent, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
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

function screenIs(wide: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    ...lightDevice(),
    matches: wide && query.includes('min-width'),
  }))
}

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))

/** The Unscheduled section under the hours, and its tabs */
const unscheduledSection = () => screen.findByRole('button', { name: /^Unscheduled \(/ })
const waitingTab = () => screen.findByRole('tab', { name: /^To Plan \(/ })
const unfixedTab = () => screen.findByRole('tab', { name: /^No Fixed Time \(/ })

/** The Daily view, showing the blocks to plan into the day */
async function open(path = `/calendar?view=daily&date=${day}`) {
  renderApp(path)
  await screen.findByTestId('day-grid')
  fireEvent.click(await unscheduledSection())
  fireEvent.click(await waitingTab())
}

const list = async () => within(await screen.findByRole('list', { name: 'Available blocks' }))
const pick = async (title: string) =>
  fireEvent.click((await list()).getByRole('button', { name: new RegExp(`^${title}`) }))
const tapTime = (hour: number) =>
  fireEvent.click(screen.getByTestId('day-grid'), { clientY: hour * 56 })

/** What the browser carries during a drag */
function carrying(id: string) {
  return {
    dataTransfer: {
      types: ['application/x-daily-journ-block'],
      getData: () => id,
      setData: () => {},
    },
  }
}

describe('Planning on the Daily view', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    // The Backlog under the Daily view
    blocksData.listOverdue.mockResolvedValue([])
    blocksData.listForRange.mockResolvedValue([])
    blocksData.listFloating.mockResolvedValue([])
    localStorage.clear()
    screenIs(true)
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
    blocksData.listAdded.mockResolvedValue([{ block_id: 'water', occurs_on: day, moved_to: null }])
    blocksData.list.mockResolvedValue([])
    blocksData.listSubBlocks.mockResolvedValue([])
    blocksData.directory.mockResolvedValue([])
    relationsData.list.mockResolvedValue([])
    for (const save of [blocksData.patch, blocksData.addInstance, blocksData.saveOccurrence]) {
      save.mockResolvedValue(undefined)
    }
  })

  it('lists the blocks on offer with what is known about them', async () => {
    await open()
    const blocks = await list()

    expect(blocks.getByRole('button', { name: /^Buy milk/ })).toHaveTextContent('Tasks · No date')
    await vi.waitFor(() =>
      expect(blocks.getByRole('button', { name: /^Drink water/ })).toHaveTextContent(
        '8 times per day · 1 of 8 planned this day',
      ),
    )
    expect(blocks.getByRole('button', { name: /^Gym/ })).toHaveTextContent('Already on this day')
    expect(blocksData.listPlannable).toHaveBeenCalledWith('habits')
  })

  it('searches and filters by type', async () => {
    await open()
    await list()

    fireEvent.change(screen.getByLabelText('Search blocks'), { target: { value: 'wat' } })
    expect((await list()).getAllByRole('listitem')).toHaveLength(1)

    fireEvent.change(screen.getByLabelText('Search blocks'), { target: { value: '' } })
    fireEvent.change(screen.getByLabelText('Type'), { target: { value: 'tasks' } })
    expect((await list()).queryByRole('button', { name: /^Drink water/ })).toBeNull()
  })

  it('places a block at the time clicked', async () => {
    await open()
    await pick('Buy milk')
    expect(screen.getByRole('status', { name: 'Placing' })).toHaveTextContent('place “Buy milk”')

    tapTime(14)

    await vi.waitFor(() =>
      expect(blocksData.patch).toHaveBeenCalledWith(
        'milk',
        expect.objectContaining({ start_date: day, start_time: '14:00', end_time: '14:30' }),
      ),
    )
    expect(screen.queryByRole('status', { name: 'Placing' })).not.toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('places a block on the day without a time', async () => {
    await open()
    await pick('Buy milk')

    click('Place here, without a time')

    await vi.waitFor(() =>
      expect(blocksData.patch).toHaveBeenCalledWith(
        'milk',
        expect.objectContaining({ start_date: day, start_time: null }),
      ),
    )
  })

  it('stops placing with Cancel or Escape', async () => {
    await open()
    await pick('Buy milk')
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('status', { name: 'Placing' })).not.toBeInTheDocument()

    await pick('Buy milk')
    click('Cancel')
    expect(screen.queryByRole('status', { name: 'Placing' })).not.toBeInTheDocument()
  })

  it('adds the ticked blocks to the day without times', async () => {
    await open()
    await list()
    fireEvent.click(screen.getByLabelText('Select “Buy milk”'))
    fireEvent.click(screen.getByLabelText('Select “Drink water”'))

    click('Add to day (2)')

    await vi.waitFor(() =>
      expect(blocksData.addInstance).toHaveBeenCalledWith('water', day, null, null),
    )
    expect(blocksData.patch).toHaveBeenCalledWith(
      'milk',
      expect.objectContaining({ start_date: day, start_time: null }),
    )
    expect(screen.getByLabelText('Select “Buy milk”')).not.toBeChecked()
  })

  it('takes a block dropped on the hours', async () => {
    await open()
    await list()
    const grid = screen.getByTestId('day-grid')
    const drop = createEvent.drop(grid, carrying('water'))
    // The test's stand-in for a drop doesn't carry a pointer position of its own
    Object.defineProperty(drop, 'clientY', { value: 10 * 56 })

    fireEvent(grid, drop)

    await vi.waitFor(() =>
      expect(blocksData.addInstance).toHaveBeenCalledWith('water', day, '10:00', null),
    )
  })

  it('takes a block dropped on the No Fixed Time tab', async () => {
    await open()
    await list()

    fireEvent.drop(screen.getByTestId('unfixed-target'), carrying('milk'))

    await vi.waitFor(() =>
      expect(blocksData.patch).toHaveBeenCalledWith(
        'milk',
        expect.objectContaining({ start_date: day, start_time: null }),
      ),
    )
  })

  describe('a repeating block already on the day', () => {
    async function placeGym() {
      await open()
      await vi.waitFor(async () =>
        expect((await list()).getByRole('button', { name: /^Gym/ })).toHaveTextContent('Already'),
      )
      await pick('Gym')
      tapTime(18)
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
    await open()
    fireEvent.click(await unfixedTab())

    const unfixed = within(await screen.findByRole('list', { name: 'No Fixed Time' }))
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

  it('keeps the list in a section under the hours on phones, to tap and place', async () => {
    screenIs(false)
    await open()
    await pick('Buy milk')

    expect(screen.getByRole('status', { name: 'Placing' })).toHaveTextContent(
      'Pick a time to place “Buy milk”',
    )
    // Blocks can't be dragged on a touch screen
    expect((await list()).getAllByRole('listitem')[0]).not.toHaveAttribute('draggable', 'true')
  })

  it('starts closed under the hours, opens on No Fixed Time, and collapses', async () => {
    renderApp(`/calendar?view=daily&date=${day}`)
    await screen.findByTestId('day-grid')
    const header = await unscheduledSection()
    expect(header).toHaveAttribute('aria-expanded', 'false')
    const hours = screen.getByRole('region', { name: 'Hours' })
    expect(hours.compareDocumentPosition(header) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

    fireEvent.click(header)
    expect(await unfixedTab()).toHaveAttribute('aria-selected', 'true')
    fireEvent.click(await waitingTab())
    expect(await list()).toBeTruthy()
    expect(await unfixedTab()).toHaveAttribute('aria-selected', 'false')

    fireEvent.click(header)
    expect(screen.queryByRole('tab')).not.toBeInTheDocument()
  })
})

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
import type { Block } from '@/data/blocks'
import { lightDevice, renderApp, session } from '../test/renderApp'
import { toDay } from './dates'

vi.mock('@/data/account', async () => (await import('../test/mockData')).account)
vi.mock('@/data/supabase', async () => (await import('../test/mockData')).database)
vi.mock('@/data/templates', async () => (await import('../test/mockData')).templatesData)
vi.mock('@/data/settings', async () => (await import('../test/mockData')).settingsData)
vi.mock('@/data/suggestions', async () => (await import('../test/mockData')).suggestionsData)
vi.mock('@/data/blocks', async () => {
  const mocks = await import('../test/mockData')
  return { blocks: mocks.blocksData, relations: mocks.relationsData }
})

const stamps = { created_at: '', updated_at: '', user_id: 'u' }
const label = (id: string, name: string, color: string) => ({ id, name, color, ...stamps })

const monday = '2026-12-07'

const block = {
  id: 'b1',
  title: 'Dentist',
  type_id: 'appointments',
  description: '',
  priority_id: 'high',
  habit_direction: null,
  start_date: monday,
  end_date: monday,
  start_time: '09:00:00',
  end_time: '10:30:00',
  time_zone: 'Asia/Manila',
  status: null,
  pane_position: null,
  tag_ids: [],
  category_ids: ['health'],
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
  ...stamps,
}
const overlapping = {
  ...block,
  id: 'b2',
  title: 'Call mum',
  priority_id: 'none',
  start_time: '09:30:00',
  end_time: '10:00:00',
  category_ids: [],
}
const noTimes = {
  ...block,
  id: 'b3',
  title: 'Water plants',
  start_time: null,
  end_time: null,
  time_zone: null,
}
const cancelled = {
  ...block,
  id: 'b4',
  title: 'Old plan',
  status: 'cancelled',
  start_time: '14:00:00',
  end_time: '15:00:00',
}
const undated = {
  ...block,
  id: 'b5',
  title: 'Buy milk',
  start_date: null,
  end_date: null,
  start_time: null,
  end_time: null,
  time_zone: null,
}

/** A block's box on the hours, which carries its place and colors */
const boxOf = (button: HTMLElement) => button.closest<HTMLElement>('[data-testid="grid-block"]')!

async function open(path = `/calendar?date=${monday}`) {
  renderApp(path)
  await screen.findByRole('navigation', { name: 'Sidebar' })
  return screen.findByTestId('day-grid')
}

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

/** Opens the Unscheduled section under the day's hours, which starts closed */
const openUnscheduled = async () =>
  fireEvent.click(await screen.findByRole('button', { name: /^Unscheduled \(/ }))

afterEach(() => {
  vi.useRealTimers()
})

describe('Calendar', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    // The Backlog under the Daily view
    blocksData.listOverdue.mockResolvedValue([])
    blocksData.listForRange.mockResolvedValue([])
    // The fixtures are around a Monday that has to be in the future, whatever day it is
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 3, 12))
    blocksData.listFloating.mockResolvedValue([])
    vi.stubGlobal('matchMedia', lightDevice)
    account.watchSession.mockImplementation((onChange) => {
      onChange(session)
      return () => {}
    })
    account.getProfile.mockResolvedValue({ name: 'Sam', username: 'sam' })
    settingsData.getSettings.mockResolvedValue(testSettings)
    settingsData.saveSettings.mockResolvedValue(undefined)
    suggestionsData.listTitles.mockResolvedValue([])
    suggestionsData.listHidden.mockResolvedValue([])
    const type = (id: string, name: string) => ({
      id,
      name,
      description: '',
      is_default: true,
      ...stamps,
    })
    templatesData.types.list.mockResolvedValue([
      type('tasks', 'Tasks'),
      type('appointments', 'Appointments'),
    ])
    templatesData.priorities.list.mockResolvedValue([
      { id: 'high', name: 'High', position: 1, is_none: false, ...stamps },
      { id: 'none', name: 'None', position: 2, is_none: true, ...stamps },
    ])
    templatesData.tags.list.mockResolvedValue([])
    templatesData.categories.list.mockResolvedValue([label('health', 'Health', 'green')])
    templatesData.frequencies.list.mockResolvedValue([])
    blocksData.listForDay.mockImplementation(async (day: string) =>
      day === monday ? [block, overlapping, noTimes] : [],
    )
    blocksData.listSubBlocks.mockResolvedValue([])
    blocksData.directory.mockResolvedValue([])
    relationsData.list.mockResolvedValue([])
    blocksData.list.mockResolvedValue([undated])
  })

  describe('the day', () => {
    it('shows blocks at their times, with their length', async () => {
      await open()

      const dentist = await screen.findByRole('button', { name: /^Dentist/ })
      // 9:00 is 9 hours of 56 pixels down, and the block lasts an hour and a half
      expect(boxOf(dentist).style.top).toBe(`${9 * 56 + 1}px`)
      expect(boxOf(dentist).style.height).toBe(`${1.5 * 56 - 2}px`)
      expect(dentist).toHaveTextContent(/9:00.*10:30/)
    })

    it('puts overlapping blocks side by side, most important on the left', async () => {
      await open()

      const dentist = await screen.findByRole('button', { name: /^Dentist/ })
      const mum = screen.getByRole('button', { name: /^Call mum/ })
      expect(boxOf(dentist).style.left).toContain('0%')
      expect(boxOf(dentist).style.width).toContain('50%')
      expect(boxOf(mum).style.left).toContain('50%')
      expect(boxOf(mum).style.width).toContain('50%')
    })

    it('uses the color of the first category', async () => {
      await open()

      expect(boxOf(await screen.findByRole('button', { name: /^Dentist/ }))).toHaveClass(
        'bg-green-100',
      )
      expect(boxOf(screen.getByRole('button', { name: /^Call mum/ }))).toHaveClass('bg-primary/15')
    })

    it('lists blocks with no times under To Plan, not on the hours', async () => {
      await open()

      await openUnscheduled()
      const section = await screen.findByRole('list', { name: 'To Plan' })
      expect(within(section).getByText('Water plants')).toBeInTheDocument()
      expect(
        within(screen.getByTestId('day-grid')).queryByText('Water plants'),
      ).not.toBeInTheDocument()
    })

    it('puts an all-day block in the band at the top of the hours', async () => {
      const trip = {
        ...noTimes,
        id: 'trip',
        title: 'Trip',
        start_time: '00:00:00',
        end_time: '23:59:00',
      }
      blocksData.listForDay.mockResolvedValue([trip, noTimes])
      await open()

      const band = await screen.findByRole('list', { name: 'All day' })
      expect(within(band).getByText('Trip')).toBeVisible()
      // A block with a date and no times is not all day, and stays in its own section
      expect(within(band).queryByText('Water plants')).toBeNull()
      await openUnscheduled()
      const section = screen.getByRole('list', { name: 'To Plan' })
      expect(within(section).getByText('Water plants')).toBeVisible()
      expect(within(section).queryByText('Trip')).toBeNull()
    })

    it('keeps four or more all-day lines behind a button', async () => {
      const lasting = ['One', 'Two', 'Three', 'Four'].map((title) => ({
        ...noTimes,
        id: title,
        title,
        start_time: '00:00:00',
        end_time: '23:59:00',
      }))
      blocksData.listForDay.mockResolvedValue(lasting)
      await open()
      const list = await screen.findByRole('list', { name: 'All day' })
      // Sorted by title, so the last of them waits
      expect(within(list).queryByText('Two')).not.toBeInTheDocument()

      click('Show 1 more line')

      expect(within(screen.getByRole('list', { name: 'All day' })).getByText('Two')).toBeVisible()
      click('Show less')
      expect(within(screen.getByRole('list', { name: 'All day' })).queryByText('Two')).toBeNull()
    })

    it('says when nothing on the day is without a time', async () => {
      blocksData.listForDay.mockResolvedValue([block])
      await open()
      await screen.findByRole('button', { name: /^Dentist/ })
      await openUnscheduled()

      expect(screen.getByText('Nothing on this day without a time.')).toBeInTheDocument()
    })

    it('keeps the Unscheduled section closed until it is opened, and closes it again', async () => {
      await open()
      const header = await screen.findByRole('button', { name: /^Unscheduled \(/ })
      expect(header).toHaveAttribute('aria-expanded', 'false')
      expect(screen.queryByRole('list', { name: 'To Plan' })).not.toBeInTheDocument()

      fireEvent.click(header)
      expect(await screen.findByRole('list', { name: 'To Plan' })).toBeInTheDocument()
      fireEvent.click(header)

      expect(screen.queryByRole('list', { name: 'To Plan' })).not.toBeInTheDocument()
    })

    it('leaves blocks that are not on the day out of To Plan', async () => {
      // Waiting for a date, and repeating on other days: both are put on days from elsewhere
      blocksData.list.mockResolvedValue([undated])
      blocksData.listFloating.mockResolvedValue([])
      await open()
      await openUnscheduled()

      const section = await screen.findByRole('list', { name: 'To Plan' })
      expect(within(section).queryByText('Buy milk')).toBeNull()
      expect(screen.queryByRole('tab', { name: /Available/ })).toBeNull()
    })

    it('marks the current time on today only', async () => {
      await open(`/calendar?date=${toDay(new Date())}`)
      expect(screen.getByTestId('now-line')).toBeInTheDocument()
    })

    it('has no current time line on another day', async () => {
      await open()
      expect(screen.queryByTestId('now-line')).not.toBeInTheDocument()
    })
  })

  describe('moving between days', () => {
    it('goes to the next and previous day', async () => {
      await open()
      await screen.findByRole('button', { name: /^Dentist/ })

      click('Next day')
      await vi.waitFor(() => expect(blocksData.listForDay).toHaveBeenCalledWith('2026-12-08'))
      expect(
        screen.getByRole('heading', { level: 2, name: /December 8, 2026/ }),
      ).toBeInTheDocument()

      click('Previous day')
      click('Previous day')
      await vi.waitFor(() => expect(blocksData.listForDay).toHaveBeenCalledWith('2026-12-06'))
    })

    it('goes to a date and back to today', async () => {
      await open()

      fireEvent.change(screen.getByLabelText('Go to date'), { target: { value: '2027-01-15' } })
      await vi.waitFor(() => expect(blocksData.listForDay).toHaveBeenCalledWith('2027-01-15'))

      click('Today')
      await vi.waitFor(() => expect(blocksData.listForDay).toHaveBeenCalledWith(toDay(new Date())))
      expect(screen.getByRole('button', { name: 'Today' })).toBeDisabled()
    })

    it('shows the day from the address, or today when it is not a day', async () => {
      await open('/calendar?date=nonsense')

      await vi.waitFor(() => expect(blocksData.listForDay).toHaveBeenCalledWith(toDay(new Date())))
    })

    it('switches between the views', async () => {
      blocksData.listForRange.mockResolvedValue([])
      await open()

      click('Weekly')

      await vi.waitFor(() => expect(screen.getAllByTestId('day-grid')).toHaveLength(7))
      expect(screen.getByRole('button', { name: 'Weekly' })).toHaveAttribute('aria-pressed', 'true')
    })
  })

  describe('status settings', () => {
    beforeEach(() => {
      blocksData.listForDay.mockResolvedValue([block, cancelled])
    })

    it('grays out a cancelled block, much lighter than the rest', async () => {
      await open()

      const old = await screen.findByRole('button', { name: /^Old plan/ })
      expect(boxOf(old)).toHaveClass('opacity-30', 'grayscale')
      fireEvent.click(screen.getByRole('button', { name: 'Show finished block tabs' }))
      expect(screen.getByRole('button', { name: 'Skipped & cancelled' })).toHaveAttribute(
        'aria-pressed',
        'true',
      )
    })

    it('hides a block set to be hidden, and brings it back on request', async () => {
      settingsData.getSettings.mockResolvedValue({ ...testSettings, cancelledDisplay: 'hide' })
      await open()
      await screen.findByRole('button', { name: /^Dentist/ })
      expect(screen.queryByRole('button', { name: /^Old plan/ })).not.toBeInTheDocument()

      fireEvent.click(screen.getByRole('button', { name: 'Show finished block tabs' }))
      const tab = screen.getByRole('button', { name: 'Skipped & cancelled' })
      expect(tab).toHaveAttribute('aria-pressed', 'false')
      fireEvent.click(tab)

      expect(boxOf(await screen.findByRole('button', { name: /^Old plan/ }))).toHaveClass(
        'opacity-30',
      )
    })

    it('hides skipped and cancelled blocks from their tab, even when the settings show them', async () => {
      await open()
      await screen.findByRole('button', { name: /^Old plan/ })

      fireEvent.click(screen.getByRole('button', { name: 'Show finished block tabs' }))
      fireEvent.click(screen.getByRole('button', { name: 'Skipped & cancelled' }))

      expect(screen.queryByRole('button', { name: /^Old plan/ })).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: /^Dentist/ })).toBeInTheDocument()
    })

    it('turns a category off from its tab under the calendar, and saves it', async () => {
      await open()
      await screen.findByRole('button', { name: /^Dentist/ })

      const tab = await screen.findByRole('button', { name: 'Health' })
      expect(tab).toHaveAttribute('aria-pressed', 'true')
      // What the settings hold once it is saved
      settingsData.getSettings.mockResolvedValue({ ...testSettings, hiddenCategoryIds: ['health'] })
      fireEvent.click(tab)

      expect(settingsData.saveSettings).toHaveBeenCalledWith({ hiddenCategoryIds: ['health'] })
      await vi.waitFor(() =>
        expect(screen.queryByRole('button', { name: /^Dentist/ })).not.toBeInTheDocument(),
      )
      expect(screen.getByRole('button', { name: 'Health' })).toHaveAttribute(
        'aria-pressed',
        'false',
      )
    })

    it('leaves out blocks of a category the settings hide, unless another of theirs is on', async () => {
      settingsData.getSettings.mockResolvedValue({ ...testSettings, hiddenCategoryIds: ['health'] })
      blocksData.listForDay.mockResolvedValue([
        block,
        { ...overlapping, category_ids: ['health', 'work'] },
      ])
      await open()

      await screen.findByRole('button', { name: /^Call mum/ })
      expect(screen.queryByRole('button', { name: /^Dentist/ })).not.toBeInTheDocument()
    })

    it('keeps the tabs for finished blocks behind an arrow at the end', async () => {
      await open()
      await screen.findByRole('button', { name: /^Dentist/ })
      expect(screen.queryByRole('button', { name: 'Completed' })).not.toBeInTheDocument()

      const arrow = screen.getByRole('button', { name: 'Show finished block tabs' })
      expect(arrow).toHaveAttribute('aria-expanded', 'false')
      fireEvent.click(arrow)

      expect(screen.getByRole('button', { name: 'Completed' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Skipped & cancelled' })).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Hide finished block tabs' }))
      expect(screen.queryByRole('button', { name: 'Completed' })).not.toBeInTheDocument()
    })

    it('hides completed blocks from their own tab, and brings them back', async () => {
      blocksData.listForDay.mockResolvedValue([{ ...block, status: 'completed' }, cancelled])
      await open()
      await screen.findByRole('button', { name: /^Dentist/ })

      fireEvent.click(screen.getByRole('button', { name: 'Show finished block tabs' }))
      fireEvent.click(screen.getByRole('button', { name: 'Completed' }))
      expect(screen.queryByRole('button', { name: /^Dentist/ })).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: /^Old plan/ })).toBeInTheDocument()

      fireEvent.click(screen.getByRole('button', { name: 'Completed' }))
      expect(screen.getByRole('button', { name: /^Dentist/ })).toBeInTheDocument()
    })

    it('crosses out when asked', async () => {
      settingsData.getSettings.mockResolvedValue({ ...testSettings, cancelledDisplay: 'cross_out' })
      await open()

      await vi.waitFor(() =>
        expect(boxOf(screen.getByRole('button', { name: /^Old plan/ }))).toHaveClass(
          'line-through',
        ),
      )
    })
  })

  describe('backlog', () => {
    // Today is the 3rd in these tests
    const report = {
      ...block,
      id: 'p1',
      title: 'Send report',
      type_id: 'tasks',
      start_date: '2026-12-01',
      end_date: '2026-12-01',
      start_time: '10:00:00',
      end_time: '11:00:00',
    }
    const chore = {
      ...noTimes,
      id: 'p2',
      title: 'Tidy desk',
      type_id: 'tasks',
      status: null,
      start_date: '2026-12-02',
      end_date: null,
      recurrence_kind: 'schedule',
      recurrence_rule: 'FREQ=DAILY',
      repeat_until: '2026-12-02',
      occurrences: [],
    }

    beforeEach(() => {
      blocksData.listForDay.mockResolvedValue([])
      blocksData.list.mockResolvedValue([])
      blocksData.listOverdue.mockResolvedValue([report])
      blocksData.listForRange.mockResolvedValue([chore])
      blocksData.directory.mockResolvedValue([])
      blocksData.patch.mockResolvedValue(undefined)
      blocksData.saveOccurrence.mockResolvedValue(undefined)
    })

    async function openBacklog() {
      await open()
      await openUnscheduled()
      fireEvent.click(await screen.findByRole('tab', { name: 'Backlog (2)' }))
      return within(await screen.findByRole('list', { name: 'Backlog' }))
    }

    it('lists what was left open before today, the latest first', async () => {
      const list = await openBacklog()

      expect(list.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
        expect.stringContaining('Tidy desk'),
        expect.stringContaining('Send report'),
      ])
      expect(blocksData.listOverdue).toHaveBeenCalledWith('2026-12-03')
      expect(blocksData.listForRange).toHaveBeenCalledWith('2026-11-03', '2026-12-02')
    })

    it('completes one on the day it was on', async () => {
      const list = await openBacklog()

      fireEvent.click(list.getByRole('button', { name: 'Complete “Tidy desk”' }))

      await vi.waitFor(() =>
        expect(blocksData.saveOccurrence).toHaveBeenCalledWith(
          'p2',
          { on: '2026-12-02', at: '00:00' },
          { status: 'completed' },
        ),
      )
    })

    it('moves a one-time block to today at its time, and only that day of a repeat', async () => {
      const list = await openBacklog()

      fireEvent.click(list.getByRole('button', { name: 'Move “Send report” to today' }))
      await vi.waitFor(() =>
        expect(blocksData.patch).toHaveBeenCalledWith(
          'p1',
          expect.objectContaining({ start_date: '2026-12-03', end_date: '2026-12-03' }),
        ),
      )

      fireEvent.click(list.getByRole('button', { name: 'Move “Tidy desk” to today' }))
      await vi.waitFor(() =>
        expect(blocksData.saveOccurrence).toHaveBeenCalledWith(
          'p2',
          { on: '2026-12-02', at: '00:00' },
          { moved_to: '2026-12-03' },
        ),
      )
    })

    it('skips or cancels one', async () => {
      const list = await openBacklog()

      fireEvent.click(list.getByRole('button', { name: 'Skip “Tidy desk”' }))
      await vi.waitFor(() =>
        expect(blocksData.saveOccurrence).toHaveBeenCalledWith(
          'p2',
          { on: '2026-12-02', at: '00:00' },
          { status: 'skipped' },
        ),
      )

      fireEvent.click(list.getByRole('button', { name: 'Cancel “Send report”' }))
      await vi.waitFor(() =>
        expect(blocksData.patch).toHaveBeenCalledWith('p1', { status: 'cancelled' }),
      )
    })

    it('opens one in its form', async () => {
      const list = await openBacklog()

      fireEvent.click(list.getByRole('button', { name: /^Send report/ }))

      expect(await screen.findByRole('dialog')).toBeInTheDocument()
      expect(screen.getByLabelText('Title')).toHaveValue('Send report')
    })
  })

  describe('repeats without set days', () => {
    const repeat = { ...noTimes, status: null, end_date: null }
    const water = {
      ...repeat,
      id: 'r1',
      title: 'Drink water',
      recurrence_kind: 'per_period',
      times_per_period: 8,
      period: 'day',
    }
    const run = { ...water, id: 'r2', title: 'Run', times_per_period: 3, period: 'week' }
    const tidy = { ...repeat, id: 'r3', title: 'Tidy up', recurrence_kind: 'general' }

    beforeEach(() => {
      blocksData.listForDay.mockResolvedValue([water])
      blocksData.listFloating.mockResolvedValue([run, tidy])
      blocksData.list.mockResolvedValue([])
      blocksData.listProgress.mockResolvedValue([{ block_id: 'r1', logged_on: monday, amount: 3 }])
      blocksData.get.mockResolvedValue(water)
      blocksData.addProgress.mockResolvedValue(4)
      blocksData.setProgress.mockResolvedValue(1)
      blocksData.saveOccurrence.mockResolvedValue(undefined)
    })

    it('counts and ticks a daily one under To Plan', async () => {
      await open()
      await openUnscheduled()
      const list = within(await screen.findByRole('list', { name: 'To Plan' }))
      expect(await list.findByText('3/8')).toBeInTheDocument()

      fireEvent.click(list.getByRole('button', { name: 'Add 1 to “Drink water”' }))
      await vi.waitFor(() => expect(blocksData.addProgress).toHaveBeenCalledWith('r1', monday, 1))

      fireEvent.click(list.getByRole('button', { name: 'Complete “Drink water”' }))
      await vi.waitFor(() =>
        expect(blocksData.saveOccurrence).toHaveBeenCalledWith(
          'r1',
          { on: monday, at: '00:00' },
          { status: 'completed' },
        ),
      )
    })

    /** A habit with an instance at 10 on the day, as ticked or not */
    const withInstance = (habit: object, status: string | null) =>
      ({
        ...habit,
        habit_direction: 'positive',
        type_id: 'habits',
        occurrences: [
          {
            occurs_on: monday,
            occurs_at: '10:00:00',
            added: true,
            start_time: '10:00:00',
            status,
          },
        ],
      }) as unknown as Block
    const instance = { on: monday, at: '10:00:00' }

    it('adds one to a daily count when an instance of it is ticked', async () => {
      const planned = withInstance(water, null)
      blocksData.listForDay.mockResolvedValue([planned])
      blocksData.get.mockResolvedValue(planned)
      const grid = within(await open())

      fireEvent.click(await grid.findByRole('button', { name: 'Complete “Drink water”' }))
      await vi.waitFor(() => expect(blocksData.addProgress).toHaveBeenCalledWith('r1', monday, 1))
      await vi.waitFor(() =>
        expect(blocksData.saveOccurrence).toHaveBeenCalledWith('r1', instance, {
          status: 'completed',
        }),
      )
      // Four of eight doesn't complete the day
      expect(blocksData.saveOccurrence).toHaveBeenCalledTimes(1)
    })

    it('takes the one back when the instance is unticked', async () => {
      const ticked = withInstance(water, 'completed')
      blocksData.listForDay.mockResolvedValue([ticked])
      blocksData.get.mockResolvedValue(ticked)
      const grid = within(await open())

      fireEvent.click(
        await grid.findByRole('button', { name: 'Complete “Drink water”', pressed: true }),
      )
      await vi.waitFor(() => expect(blocksData.addProgress).toHaveBeenCalledWith('r1', monday, -1))
      await vi.waitFor(() =>
        expect(blocksData.saveOccurrence).toHaveBeenCalledWith('r1', instance, { status: null }),
      )
    })

    it('asks how much an instance added to a goal with a unit', async () => {
      const litres = withInstance(
        { ...water, completion_kind: 'goal', goal_amount: 2, goal_unit: 'L' },
        null,
      )
      blocksData.listForDay.mockResolvedValue([litres])
      blocksData.listProgress.mockResolvedValue([
        { block_id: 'r1', logged_on: monday, amount: 0.5 },
      ])
      blocksData.get.mockResolvedValue(litres)
      blocksData.addProgress.mockResolvedValue(1.25)
      const grid = within(await open())

      fireEvent.click(await grid.findByRole('button', { name: 'Complete “Drink water”' }))
      const amount = await screen.findByLabelText('Amount in L')
      // What is left of the goal, to start with
      expect(amount).toHaveValue(1.5)
      fireEvent.change(amount, { target: { value: '0.75' } })
      fireEvent.click(screen.getByRole('button', { name: 'Add' }))

      await vi.waitFor(() =>
        expect(blocksData.addProgress).toHaveBeenCalledWith('r1', monday, 0.75),
      )
      await vi.waitFor(() =>
        expect(blocksData.saveOccurrence).toHaveBeenCalledWith('r1', instance, {
          status: 'completed',
        }),
      )
    })

    it('shows how many times a habit was done, once it is more than once', async () => {
      const often = {
        ...tidy,
        habit_direction: 'positive',
        type_id: 'habits',
        occurrences: ['09:00:00', '13:00:00', '17:00:00'].map((at) => ({
          occurs_on: monday,
          occurs_at: at,
          added: true,
          start_time: at,
          status: 'completed',
        })),
      }
      blocksData.listForDay.mockResolvedValue([often])
      const grid = within(await open())

      expect((await grid.findAllByText('3/1')).length).toBe(3)
    })

    it('shows an instance added to the day on the hours', async () => {
      const planned = {
        ...run,
        occurrences: [
          {
            occurs_on: monday,
            occurs_at: '10:00:00',
            added: true,
            start_time: '10:00:00',
            status: null,
          },
        ],
      } as unknown as Block
      blocksData.listForDay.mockResolvedValue([water, planned])
      await open()

      expect(await screen.findByRole('button', { name: /^Run/ })).toBeInTheDocument()
    })
  })

  describe('ratings', () => {
    const faces = { id: 'faces', name: 'Faces', steps: ['😞', '🙂', '😄'], is_default: true }

    beforeEach(() => {
      templatesData.ratingScales.list.mockResolvedValue([faces])
      blocksData.patch.mockResolvedValue(undefined)
    })

    const complete = async () =>
      fireEvent.click(await screen.findByRole('button', { name: 'Complete “Dentist”' }))

    it('asks how it went when a block is set to, and saves the answer', async () => {
      blocksData.listForDay.mockResolvedValue([{ ...block, ask_rating: true }])
      await open()
      await complete()

      const ask = within(await screen.findByRole('dialog', { name: 'How did it go?' }))
      fireEvent.click(await ask.findByRole('button', { name: '3 of 3: 😄' }))
      fireEvent.change(ask.getByLabelText('Note (optional)'), { target: { value: 'Quick' } })
      fireEvent.click(ask.getByRole('button', { name: 'Save rating' }))

      await vi.waitFor(() =>
        expect(blocksData.patch).toHaveBeenCalledWith('b1', {
          rating: 3,
          rating_of: 3,
          rating_note: 'Quick',
        }),
      )
      await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    })

    it('can be skipped', async () => {
      blocksData.listForDay.mockResolvedValue([{ ...block, ask_rating: true }])
      await open()
      await complete()

      fireEvent.click(await screen.findByRole('button', { name: 'Skip' }))

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(blocksData.patch).toHaveBeenCalledTimes(1)
    })

    it('asks nothing of a block that isn’t set to', async () => {
      await open()
      await complete()
      await vi.waitFor(() => expect(blocksData.patch).toHaveBeenCalled())

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    it('shows the rating of a completed block when it is opened', async () => {
      blocksData.listForDay.mockResolvedValue([
        { ...block, status: 'completed', rating: 2, rating_of: 3, rating_note: 'Fine' },
      ])
      await open()
      fireEvent.click(await screen.findByRole('button', { name: /^Dentist/ }))

      const section = within(await screen.findByRole('region', { name: 'How it went' }))
      expect(section.getByRole('button', { name: '2 of 3: 🙂' })).toHaveAttribute(
        'aria-pressed',
        'true',
      )
      expect(section.getByLabelText('Note (optional)')).toHaveValue('Fine')
    })
  })

  describe('adding and changing blocks', () => {
    it('opens a new block at the time clicked, rounded to a quarter of an hour', async () => {
      const grid = await open()
      await screen.findByRole('button', { name: /^Dentist/ })

      // 20 pixels past 9:00 is a little over 21 minutes
      fireEvent.click(grid, { clientY: 9 * 56 + 20 })

      const dialog = await screen.findByRole('dialog', { name: 'New block' })
      expect(within(dialog).getByLabelText('Start date')).toHaveValue('2026-12-07')
      expect(within(dialog).getByLabelText('Start time')).toHaveValue('09:15')
      // The end follows from the default duration
      expect(within(dialog).getByLabelText('End time')).toHaveValue('09:45')
    })

    it('saves the new block and closes', async () => {
      blocksData.create.mockResolvedValue(undefined)
      const grid = await open()
      await screen.findByRole('button', { name: /^Dentist/ })
      fireEvent.click(grid, { clientY: 14 * 56 })

      const dialog = await screen.findByRole('dialog', { name: 'New block' })
      fireEvent.change(within(dialog).getByLabelText('Title'), { target: { value: 'Lunch' } })
      fireEvent.click(within(dialog).getByRole('button', { name: 'Add block' }))

      await vi.waitFor(() =>
        expect(blocksData.create).toHaveBeenCalledWith(
          expect.objectContaining({
            title: 'Lunch',
            startDate: '2026-12-07',
            startTime: '14:00',
            endTime: '14:30',
          }),
        ),
      )
      await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      // Reloads the day
      await vi.waitFor(() => expect(blocksData.listForDay.mock.calls.length).toBeGreaterThan(1))
    })

    it('opens a new block from the button, at 9:00 on the day shown', async () => {
      await open()
      await screen.findByRole('button', { name: /^Dentist/ })
      await vi.waitFor(() =>
        expect(screen.getByRole('button', { name: 'New block' })).toBeEnabled(),
      )

      click('New block')

      const dialog = await screen.findByRole('dialog', { name: 'New block' })
      expect(within(dialog).getByLabelText('Start date')).toHaveValue('2026-12-07')
      expect(within(dialog).getByLabelText('Start time')).toHaveValue('09:00')
    })

    it('opens a block to change it, without starting a new one', async () => {
      await open()
      fireEvent.click(await screen.findByRole('button', { name: /^Dentist/ }))

      const dialog = await screen.findByRole('dialog', { name: 'Edit block' })
      expect(within(dialog).getByLabelText('Title')).toHaveValue('Dentist')
      expect(within(dialog).getByLabelText('Start date')).toHaveValue('2026-12-07')
      expect(within(dialog).getByLabelText('Start time')).toHaveValue('09:00')
      expect(screen.queryByRole('dialog', { name: 'New block' })).not.toBeInTheDocument()
    })

    it('opens blocks from the side lists', async () => {
      await open()
      await openUnscheduled()
      const list = await screen.findByRole('list', { name: 'To Plan' })

      fireEvent.click(within(list).getByRole('button', { name: 'Water plants' }))

      expect(await screen.findByRole('dialog', { name: 'Edit block' })).toBeInTheDocument()
    })

    it('saves changes to a block', async () => {
      blocksData.update.mockResolvedValue(undefined)
      await open()
      fireEvent.click(await screen.findByRole('button', { name: /^Dentist/ }))

      const dialog = await screen.findByRole('dialog', { name: 'Edit block' })
      fireEvent.change(within(dialog).getByLabelText('Title'), {
        target: { value: 'Dentist visit' },
      })
      fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))

      await vi.waitFor(() =>
        expect(blocksData.update).toHaveBeenCalledWith(
          'b1',
          expect.objectContaining({ title: 'Dentist visit' }),
        ),
      )
      await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    })

    it('asks before deleting a block', async () => {
      blocksData.remove.mockResolvedValue(undefined)
      await open()
      fireEvent.click(await screen.findByRole('button', { name: /^Dentist/ }))
      const dialog = await screen.findByRole('dialog', { name: 'Edit block' })

      fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
      expect(blocksData.remove).not.toHaveBeenCalled()
      fireEvent.click(within(dialog).getByRole('button', { name: 'Keep it' }))
      expect(within(dialog).getByRole('button', { name: 'Delete' })).toBeInTheDocument()

      fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
      fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm delete' }))

      await vi.waitFor(() => expect(blocksData.remove).toHaveBeenCalledWith('b1'))
      await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    })

    it('closes without saving', async () => {
      const grid = await open()
      await screen.findByRole('button', { name: /^Dentist/ })
      fireEvent.click(grid, { clientY: 100 })
      await screen.findByRole('dialog')

      fireEvent.click(screen.getByRole('button', { name: 'Close' }))

      await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      expect(blocksData.create).not.toHaveBeenCalled()
    })
  })

  describe('choosing blocks', () => {
    const chooseWithShift = (name: RegExp) =>
      fireEvent.click(screen.getByRole('button', { name }), { shiftKey: true })

    it('chooses blocks with shift and click, and then with a plain tap', async () => {
      await open()
      await screen.findByRole('button', { name: /^Dentist/ })

      chooseWithShift(/^Dentist/)
      const bar = screen.getByRole('toolbar', { name: 'Chosen blocks' })
      expect(within(bar).getByText('1 chosen')).toBeInTheDocument()

      // A tap while choosing chooses, and does not open the block
      fireEvent.click(screen.getByRole('button', { name: /^Call mum/ }))
      expect(within(bar).getByText('2 chosen')).toBeInTheDocument()
      expect(screen.queryByRole('dialog', { name: 'Edit block' })).not.toBeInTheDocument()

      // Tapping a chosen block lets it go
      fireEvent.click(screen.getByRole('button', { name: /^Call mum/ }))
      expect(within(bar).getByText('1 chosen')).toBeInTheDocument()
    })

    it('has nothing to save until a block has moved', async () => {
      await open()
      await screen.findByRole('button', { name: /^Dentist/ })
      chooseWithShift(/^Dentist/)

      expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    })

    it('lets go of everything on cancel', async () => {
      await open()
      await screen.findByRole('button', { name: /^Dentist/ })
      chooseWithShift(/^Dentist/)

      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))

      expect(screen.queryByRole('toolbar', { name: 'Chosen blocks' })).not.toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: /^Dentist/ }))
      expect(await screen.findByRole('dialog', { name: 'Edit block' })).toBeInTheDocument()
    })

    it('archives every chosen block', async () => {
      await open()
      await screen.findByRole('button', { name: /^Dentist/ })
      chooseWithShift(/^Dentist/)
      chooseWithShift(/^Call mum/)

      fireEvent.click(screen.getByRole('button', { name: 'Archive' }))

      await vi.waitFor(() => {
        expect(blocksData.archive).toHaveBeenCalledWith('b1', true)
        expect(blocksData.archive).toHaveBeenCalledWith('b2', true)
      })
      expect(screen.queryByRole('toolbar', { name: 'Chosen blocks' })).not.toBeInTheDocument()
    })

    it('asks before deleting every chosen block', async () => {
      await open()
      await screen.findByRole('button', { name: /^Dentist/ })
      chooseWithShift(/^Dentist/)
      chooseWithShift(/^Call mum/)

      fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
      expect(blocksData.remove).not.toHaveBeenCalled()
      expect(screen.getByText(/Delete these 2 blocks/)).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Confirm delete' }))

      await vi.waitFor(() => {
        expect(blocksData.remove).toHaveBeenCalledWith('b1')
        expect(blocksData.remove).toHaveBeenCalledWith('b2')
      })
    })
  })

  it('opens the block a tapped reminder points to', async () => {
    blocksData.get.mockResolvedValue(block)
    await open(`/calendar?view=daily&date=${monday}&block=b1`)

    const dialog = within(await screen.findByRole('dialog', { name: 'Edit block' }))
    expect(dialog.getByLabelText('Title')).toHaveValue('Dentist')
    expect(blocksData.get).toHaveBeenCalledWith('b1', monday)
  })

  describe('status actions', () => {
    const gym = {
      ...block,
      id: 'r1',
      title: 'Gym',
      start_time: '18:00:00',
      end_time: '19:00:00',
      recurrence_kind: 'schedule',
      recurrence_rule: 'FREQ=DAILY',
      end_date: monday,
      occurrences: [],
    }

    beforeEach(() => {
      blocksData.patch.mockResolvedValue(undefined)
      blocksData.saveOccurrence.mockResolvedValue(undefined)
    })

    async function openBlock(title: string) {
      await open()
      fireEvent.click(await screen.findByRole('button', { name: new RegExp(`^${title}`) }))
      return within(await screen.findByRole('dialog', { name: 'Edit block' }))
    }

    const actionNames = (dialog: ReturnType<typeof within>) =>
      within(dialog.getByRole('group', { name: 'Actions' }))
        .getAllByRole('button')
        .map((button) => button.textContent)

    it('completes a block with its check mark, without opening it', async () => {
      await open()
      const check = await screen.findByRole('button', { name: 'Complete “Dentist”' })
      expect(check).toHaveAttribute('aria-pressed', 'false')

      fireEvent.click(check)

      await vi.waitFor(() =>
        expect(blocksData.patch).toHaveBeenCalledWith('b1', { status: 'completed' }),
      )
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    it('takes a completion back with the same check mark', async () => {
      blocksData.listForDay.mockResolvedValue([{ ...block, status: 'completed' }])
      await open()

      const check = await screen.findByRole('button', { name: 'Complete “Dentist”' })
      expect(check).toHaveAttribute('aria-pressed', 'true')
      fireEvent.click(check)

      await vi.waitFor(() => expect(blocksData.patch).toHaveBeenCalledWith('b1', { status: null }))
    })

    it('completes blocks in the side lists', async () => {
      await open()
      await openUnscheduled()

      fireEvent.click(await screen.findByRole('button', { name: 'Complete “Water plants”' }))

      await vi.waitFor(() =>
        expect(blocksData.patch).toHaveBeenCalledWith('b3', { status: 'completed' }),
      )
    })

    it('offers complete, postpone, cancel and delete for a one-time block', async () => {
      const dialog = await openBlock('Dentist')

      expect(actionNames(dialog)).toEqual([
        'Complete',
        'Cancel block',
        'Postpone',
        'Duplicate',
        'Archive',
        'Delete',
      ])
    })

    it('archives a block from its dialog', async () => {
      const dialog = await openBlock('Dentist')

      fireEvent.click(dialog.getByRole('button', { name: 'Archive' }))

      await vi.waitFor(() => expect(blocksData.archive).toHaveBeenCalledWith('b1', true))
    })

    it('restores an archived block', async () => {
      blocksData.listForDay.mockImplementation(async () => [
        { ...block, archived_at: '2026-12-01T00:00:00Z' },
      ])
      const dialog = await openBlock('Dentist')

      fireEvent.click(dialog.getByRole('button', { name: 'Restore' }))

      await vi.waitFor(() => expect(blocksData.archive).toHaveBeenCalledWith('b1', false))
    })

    it('offers skip for habits', async () => {
      templatesData.types.list.mockResolvedValue([
        { id: 'appointments', name: 'Habits', description: '', is_default: true, ...stamps },
      ])
      const dialog = await openBlock('Dentist')

      expect(actionNames(dialog)).toContain('Skip')
    })

    it('starts a copy of a block from its dialog', async () => {
      const dialog = await openBlock('Dentist')

      fireEvent.click(dialog.getByRole('button', { name: 'Duplicate' }))

      const form = within(await screen.findByRole('dialog', { name: 'New block' }))
      expect(form.getByText(/A copy of “Dentist”/)).toBeInTheDocument()
      expect(form.getByLabelText('Title')).toHaveValue('Dentist')
      expect(form.getByLabelText('Start time')).toHaveValue('09:00')
      expect(blocksData.create).not.toHaveBeenCalled()
    })

    it('cancels a block and closes', async () => {
      const dialog = await openBlock('Dentist')

      fireEvent.click(dialog.getByRole('button', { name: 'Cancel block' }))

      await vi.waitFor(() =>
        expect(blocksData.patch).toHaveBeenCalledWith('b1', { status: 'cancelled' }),
      )
      await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    })

    it('postpones by taking the date away, keeping the status and times', async () => {
      const dialog = await openBlock('Dentist')

      fireEvent.click(dialog.getByRole('button', { name: 'Postpone' }))

      await vi.waitFor(() =>
        expect(blocksData.patch).toHaveBeenCalledWith('b1', { start_date: null, end_date: null }),
      )
    })

    it('gives a repeating block a status for that day only', async () => {
      blocksData.listForDay.mockResolvedValue([gym])
      const dialog = await openBlock('Gym')
      expect(actionNames(dialog)).toEqual([
        'Complete',
        'Skip',
        'Cancel block',
        'Detach from series',
        'Duplicate',
        'Archive',
        'Delete',
      ])

      fireEvent.click(dialog.getByRole('button', { name: 'Skip' }))

      await vi.waitFor(() =>
        expect(blocksData.saveOccurrence).toHaveBeenCalledWith(
          'r1',
          { on: monday, at: '00:00' },
          { status: 'skipped' },
        ),
      )
      expect(blocksData.patch).not.toHaveBeenCalled()
    })

    it('shows the status and time saved for a day of a repeating block', async () => {
      blocksData.listForDay.mockResolvedValue([
        {
          ...gym,
          occurrences: [
            {
              occurs_on: monday,
              occurs_at: '00:00:00',
              status: 'skipped',
              start_time: '07:00:00',
              duration_minutes: 90,
              pane_position: null,
            },
          ],
        },
      ])
      const dialog = await openBlock('Gym')

      expect(dialog.getByRole('button', { name: 'Skip' })).toHaveAttribute('aria-pressed', 'true')
      const box = boxOf(screen.getByRole('button', { name: /^Gym/, hidden: true }))
      expect(box.style.top).toBe(`${7 * 56 + 1}px`)
      expect(box).toHaveClass('line-through')
    })

    it('asks which days to delete, and says when it is all of them', async () => {
      blocksData.listForDay.mockResolvedValue([gym])
      const dialog = await openBlock('Gym')

      fireEvent.click(dialog.getByRole('button', { name: 'Delete' }))
      const which = within(dialog.getByRole('group', { name: 'Delete which' }))
      expect(which.getAllByRole('button').map((button) => button.textContent)).toEqual([
        'This one',
        'This and future',
        'All',
        'Keep it',
      ])
      fireEvent.click(which.getByRole('button', { name: 'All' }))

      expect(dialog.getByText(/and all its repeats/)).toBeInTheDocument()
    })

    it('deletes one day of a repeating block', async () => {
      blocksData.listForDay.mockResolvedValue([gym])
      const dialog = await openBlock('Gym')

      fireEvent.click(dialog.getByRole('button', { name: 'Delete' }))
      fireEvent.click(dialog.getByRole('button', { name: 'This one' }))
      fireEvent.click(dialog.getByRole('button', { name: 'Confirm delete' }))

      await vi.waitFor(() =>
        expect(blocksData.removeDay).toHaveBeenCalledWith(
          'r1',
          expect.objectContaining({ on: monday }),
        ),
      )
      expect(blocksData.remove).not.toHaveBeenCalled()
    })

    it('deletes a day and all after it by ending the series', async () => {
      blocksData.listForDay.mockResolvedValue([
        { ...gym, start_date: '2026-12-01', end_date: '2026-12-01' },
      ])
      const dialog = await openBlock('Gym')

      fireEvent.click(dialog.getByRole('button', { name: 'Delete' }))
      fireEvent.click(dialog.getByRole('button', { name: 'This and future' }))
      fireEvent.click(dialog.getByRole('button', { name: 'Confirm delete' }))

      await vi.waitFor(() => expect(blocksData.clearDays).toHaveBeenCalledWith('r1', monday))
      expect(blocksData.patch).toHaveBeenCalledWith('r1', { repeat_until: '2026-12-06' })
    })

    it('detaches a day with its times', async () => {
      blocksData.listForDay.mockResolvedValue([gym])
      blocksData.detachDay.mockResolvedValue('single')
      const dialog = await openBlock('Gym')

      fireEvent.click(dialog.getByRole('button', { name: 'Detach from series' }))
      fireEvent.click(dialog.getByRole('button', { name: 'Confirm detach' }))

      await vi.waitFor(() =>
        expect(blocksData.detachDay).toHaveBeenCalledWith(
          'r1',
          expect.objectContaining({ on: monday }),
          expect.objectContaining({
            start_date: monday,
            start_time: '18:00:00',
            end_time: '19:00:00',
          }),
        ),
      )
    })

    describe('saving a day of a repeating block', () => {
      const series = { ...gym, start_date: '2026-12-01', end_date: '2026-12-01' }

      beforeEach(() => {
        blocksData.listForDay.mockResolvedValue([series])
        blocksData.update.mockResolvedValue(undefined)
        blocksData.splitSeries.mockResolvedValue('later')
        blocksData.get.mockResolvedValue({
          ...series,
          id: 'later',
          start_date: monday,
          end_date: monday,
        })
      })

      async function rename() {
        const dialog = await openBlock('Gym')
        // The form holds the day that was opened
        expect(dialog.getByLabelText('Start date')).toHaveValue('2026-12-07')
        expect(dialog.getByLabelText('Start time')).toHaveValue('18:00')
        fireEvent.change(dialog.getByLabelText('Title'), { target: { value: 'Swim' } })
        fireEvent.click(dialog.getByRole('button', { name: 'Save' }))
        return within(await screen.findByRole('dialog', { name: 'Change repeating block' }))
      }

      it('keeps the change to that day with This one', async () => {
        fireEvent.click((await rename()).getByRole('button', { name: 'This one' }))

        await vi.waitFor(() =>
          expect(blocksData.saveOccurrence).toHaveBeenCalledWith(
            'r1',
            { on: monday, at: '00:00' },
            { overrides: { title: 'Swim' } },
          ),
        )
        expect(blocksData.update).not.toHaveBeenCalled()
      })

      it('changes the series, from its own first day, with All', async () => {
        fireEvent.click((await rename()).getByRole('button', { name: 'All' }))

        await vi.waitFor(() =>
          expect(blocksData.update).toHaveBeenCalledWith(
            'r1',
            expect.objectContaining({ title: 'Swim', startDate: '2026-12-01', startTime: '18:00' }),
          ),
        )
      })

      it('splits the series first with This and future', async () => {
        fireEvent.click((await rename()).getByRole('button', { name: 'This and future' }))

        await vi.waitFor(() =>
          expect(blocksData.update).toHaveBeenCalledWith(
            'later',
            expect.objectContaining({ title: 'Swim', startDate: monday }),
          ),
        )
        expect(blocksData.splitSeries).toHaveBeenCalledWith('r1', monday)
      })

      it('shows a day with its own details, and can reset it', async () => {
        blocksData.listForDay.mockResolvedValue([
          {
            ...series,
            occurrences: [
              {
                occurs_on: monday,
                occurs_at: '00:00:00',
                added: false,
                overrides: { title: 'Swim' },
              },
            ],
          },
        ])
        const dialog = await openBlock('Swim')

        expect(dialog.getByText(/This day has its own changes/)).toBeInTheDocument()
        fireEvent.click(dialog.getByRole('button', { name: 'Reset to series' }))

        await vi.waitFor(() =>
          expect(blocksData.saveOccurrence).toHaveBeenCalledWith(
            'r1',
            { on: monday, at: '00:00' },
            { overrides: null, start_time: null, duration_minutes: null, moved_to: null },
          ),
        )
      })

      it('asks which days a new sub-block is for', async () => {
        blocksData.create.mockResolvedValue(undefined)
        const dialog = await openBlock('Gym')
        const addSubBlock = async (choice: string) => {
          fireEvent.click(dialog.getByRole('button', { name: 'New sub-block' }))
          const ask = within(await screen.findByRole('dialog', { name: 'New sub-block' }))
          fireEvent.click(ask.getByRole('button', { name: choice }))
        }

        await addSubBlock('Every day of the series')
        const form = within(await screen.findByRole('dialog', { name: 'New block' }))
        expect(form.getByText(/It repeats along with “Gym”/)).toBeInTheDocument()
        fireEvent.change(form.getByLabelText('Title'), { target: { value: 'Stretch' } })
        fireEvent.click(form.getByRole('button', { name: 'Add block' }))

        await vi.waitFor(() =>
          expect(blocksData.create).toHaveBeenCalledWith(
            expect.objectContaining({
              title: 'Stretch',
              startDate: '2026-12-01',
              startTime: '18:00',
              recurrence: expect.objectContaining({ kind: 'schedule', unit: 'day' }),
            }),
            'r1',
            { follows_parent: true },
          ),
        )
      })
    })

    it('shows a problem saving', async () => {
      blocksData.patch.mockRejectedValue(new Error('Could not save'))
      await open()

      fireEvent.click(await screen.findByRole('button', { name: 'Complete “Dentist”' }))

      expect(await screen.findByRole('alert')).toHaveTextContent('Could not save')
    })
  })

  describe('sub-blocks and related blocks', () => {
    const routine = {
      ...block,
      id: 'p',
      title: 'Routine',
      start_time: '07:00:00',
      end_time: '09:00:00',
    }
    const stretch = {
      ...block,
      id: 'c',
      title: 'Stretch',
      parent_id: 'p',
      start_time: '07:00:00',
      end_time: '07:30:00',
    }
    const done = {
      ...stretch,
      id: 'd',
      title: 'Breakfast',
      status: 'completed',
      start_time: '08:00:00',
      end_time: '08:45:00',
    }
    const entry = (item: typeof block) => ({
      id: item.id,
      title: item.title,
      parent_id: item.parent_id,
      recurrence_kind: item.recurrence_kind,
      status: item.status,
    })

    beforeEach(() => {
      localStorage.removeItem('sub-blocks')
      blocksData.listForDay.mockResolvedValue([routine, stretch, done])
      blocksData.listSubBlocks.mockResolvedValue([stretch, done])
      blocksData.directory.mockResolvedValue(
        [routine, stretch, done, noTimes].map((item) => entry(item as typeof block)),
      )
      blocksData.patch.mockResolvedValue(undefined)
      blocksData.saveOccurrence.mockResolvedValue(undefined)
    })

    const parentButton = () => screen.findByRole('button', { name: /^Routine/ })
    const expand = async () =>
      fireEvent.click(await screen.findByRole('button', { name: 'Expand sub-blocks of “Routine”' }))

    it('starts collapsed, showing progress and how many are hidden', async () => {
      await open()

      await vi.waitFor(async () => expect(await parentButton()).toHaveTextContent('1/2'))
      expect(await parentButton()).toHaveTextContent('2 sub-blocks hidden')
      expect(screen.queryByRole('button', { name: /^Stretch/ })).not.toBeInTheDocument()
    })

    it('expands and collapses a parent, and remembers it', async () => {
      await open()
      await expand()

      expect(screen.getByRole('button', { name: /^Stretch/ })).toBeInTheDocument()
      expect(boxOf(screen.getByRole('button', { name: /^Stretch/ })).style.left).toContain('30%')
      expect(JSON.parse(localStorage.getItem('sub-blocks')!)).toEqual({ p: false })

      fireEvent.click(screen.getByRole('button', { name: 'Collapse sub-blocks of “Routine”' }))
      expect(screen.queryByRole('button', { name: /^Stretch/ })).not.toBeInTheDocument()
    })

    it('starts expanded when the settings say so', async () => {
      settingsData.getSettings.mockResolvedValue({ ...testSettings, subblocksCollapsed: false })
      await open()

      expect(await screen.findByRole('button', { name: /^Stretch/ })).toBeInTheDocument()
    })

    it('names the parent of a sub-block outside its hours', async () => {
      blocksData.listForDay.mockResolvedValue([
        routine,
        { ...stretch, start_time: '11:00:00', end_time: '12:00:00' },
      ])
      await open()

      await vi.waitFor(async () =>
        expect(await screen.findByRole('button', { name: /^Stretch/ })).toHaveTextContent(
          'in Routine',
        ),
      )
    })

    it('asks before completing a parent with unfinished sub-blocks', async () => {
      await open()
      await vi.waitFor(async () => expect(await parentButton()).toHaveTextContent('1/2'))

      click('Complete “Routine”')
      const question = within(
        await screen.findByRole('dialog', { name: 'Complete sub-blocks too?' }),
      )
      expect(blocksData.patch).not.toHaveBeenCalled()
      fireEvent.click(question.getByRole('button', { name: 'This and its sub-blocks' }))

      await vi.waitFor(() => expect(blocksData.patch).toHaveBeenCalledTimes(2))
      expect(blocksData.patch).toHaveBeenCalledWith('p', { status: 'completed' })
      expect(blocksData.patch).toHaveBeenCalledWith('c', { status: 'completed' })
    })

    it('completes only the parent when asked to', async () => {
      await open()
      await vi.waitFor(async () => expect(await parentButton()).toHaveTextContent('1/2'))

      click('Complete “Routine”')
      fireEvent.click(await screen.findByRole('button', { name: 'Only this' }))

      await vi.waitFor(() => expect(blocksData.patch).toHaveBeenCalledTimes(1))
      expect(blocksData.patch).toHaveBeenCalledWith('p', { status: 'completed' })
    })

    async function openParent() {
      await open()
      await vi.waitFor(async () => expect(await parentButton()).toHaveTextContent('1/2'))
      fireEvent.click(await parentButton())
      return within(await screen.findByRole('dialog', { name: 'Edit block' }))
    }

    it('asks the same from the dialog', async () => {
      const dialog = await openParent()

      fireEvent.click(dialog.getByRole('button', { name: 'Complete' }))
      expect(blocksData.patch).not.toHaveBeenCalled()
      fireEvent.click(dialog.getByRole('button', { name: 'This and its sub-blocks' }))

      await vi.waitFor(() => expect(blocksData.patch).toHaveBeenCalledTimes(2))
    })

    it('asks what happens to sub-blocks when deleting their parent', async () => {
      blocksData.remove.mockResolvedValue(undefined)
      blocksData.removeTree.mockResolvedValue(undefined)
      const dialog = await openParent()

      fireEvent.click(dialog.getByRole('button', { name: 'Delete' }))
      expect(dialog.getByText(/keeps its sub-blocks/)).toBeInTheDocument()
      fireEvent.click(dialog.getByRole('button', { name: 'Delete with sub-blocks' }))

      await vi.waitFor(() => expect(blocksData.removeTree).toHaveBeenCalledWith('p'))
      expect(blocksData.remove).not.toHaveBeenCalled()
    })

    it('can delete a parent and keep its sub-blocks', async () => {
      blocksData.remove.mockResolvedValue(undefined)
      const dialog = await openParent()

      fireEvent.click(dialog.getByRole('button', { name: 'Delete' }))
      fireEvent.click(dialog.getByRole('button', { name: 'Delete only this' }))

      await vi.waitFor(() => expect(blocksData.remove).toHaveBeenCalledWith('p'))
      expect(blocksData.removeTree).not.toHaveBeenCalled()
    })

    it('lists sub-blocks, and detaches and attaches them', async () => {
      const dialog = await openParent()
      const list = within(dialog.getByRole('list', { name: 'Sub-blocks' }))
      expect(list.getByRole('button', { name: 'Stretch' })).toBeInTheDocument()

      fireEvent.click(list.getByRole('button', { name: 'Detach “Stretch”' }))
      await vi.waitFor(() =>
        expect(blocksData.patch).toHaveBeenCalledWith('c', {
          parent_id: null,
          parent_day: null,
          follows_parent: false,
        }),
      )

      fireEvent.change(dialog.getByLabelText('Attach an existing block'), {
        target: { value: 'b3' },
      })
      fireEvent.click(dialog.getByRole('button', { name: 'Attach' }))
      await vi.waitFor(() =>
        expect(blocksData.patch).toHaveBeenCalledWith('b3', {
          parent_id: 'p',
          parent_day: null,
          follows_parent: false,
        }),
      )
    })

    it('creates a new sub-block starting with its parent', async () => {
      blocksData.create.mockResolvedValue(undefined)
      const dialog = await openParent()

      fireEvent.click(dialog.getByRole('button', { name: 'New sub-block' }))
      const form = within(await screen.findByRole('dialog', { name: 'New block' }))
      expect(form.getByText('Inside “Routine”')).toBeInTheDocument()
      expect(form.getByLabelText('Start date')).toHaveValue('2026-12-07')
      expect(form.getByLabelText('Start time')).toHaveValue('07:00')
      fireEvent.change(form.getByLabelText('Title'), { target: { value: 'Journal' } })
      fireEvent.click(form.getByRole('button', { name: 'Add block' }))

      await vi.waitFor(() =>
        expect(blocksData.create).toHaveBeenCalledWith(
          expect.objectContaining({ title: 'Journal' }),
          'p',
        ),
      )
    })

    it('opens a sub-block from its parent, and goes back up', async () => {
      blocksData.get.mockImplementation(async (id: string) => (id === 'c' ? stretch : routine))
      const dialog = await openParent()

      fireEvent.click(
        within(dialog.getByRole('list', { name: 'Sub-blocks' })).getByRole('button', {
          name: 'Stretch',
        }),
      )

      await vi.waitFor(() => expect(screen.getByLabelText('Title')).toHaveValue('Stretch'))
      const parents = within(screen.getByRole('list', { name: 'Parent block' }))
      fireEvent.click(parents.getByRole('button', { name: 'Routine' }))
      await vi.waitFor(() => expect(screen.getByLabelText('Title')).toHaveValue('Routine'))
    })

    it('relates and unlinks blocks', async () => {
      relationsData.add.mockResolvedValue(undefined)
      relationsData.remove.mockResolvedValue(undefined)
      relationsData.list.mockResolvedValue([{ block_a: 'b3', block_b: 'p' }])
      const dialog = await openParent()
      const list = within(await screen.findByRole('list', { name: 'Related blocks' }))

      fireEvent.click(list.getByRole('button', { name: 'Unlink “Water plants”' }))
      await vi.waitFor(() => expect(relationsData.remove).toHaveBeenCalledWith('p', 'b3'))

      fireEvent.change(dialog.getByLabelText('Relate another block'), { target: { value: 'c' } })
      fireEvent.click(dialog.getByRole('button', { name: 'Relate' }))
      await vi.waitFor(() => expect(relationsData.add).toHaveBeenCalledWith('p', 'c'))
    })
  })

  describe('events', () => {
    const party = { ...block, id: 'ev', title: 'Party', auto_completes: true, category_ids: [] }
    const past = {
      ...party,
      start_date: '2020-01-06',
      end_date: '2020-01-06',
    }

    it('have no check mark and no Complete button', async () => {
      blocksData.listForDay.mockResolvedValue([party])
      await open()
      const button = await screen.findByRole('button', { name: /^Party/ })
      expect(screen.queryByRole('button', { name: 'Complete “Party”' })).not.toBeInTheDocument()

      fireEvent.click(button)

      const dialog = within(await screen.findByRole('dialog', { name: 'Edit block' }))
      expect(dialog.queryByRole('button', { name: 'Complete' })).not.toBeInTheDocument()
      expect(dialog.getByRole('button', { name: 'Cancel block' })).toBeInTheDocument()
      expect(dialog.getByRole('button', { name: 'Postpone' })).toBeInTheDocument()
    })

    it('without times, have no check mark either', async () => {
      blocksData.listForDay.mockResolvedValue([{ ...party, start_time: null, end_time: null }])
      await open()

      await openUnscheduled()
      await screen.findByRole('list', { name: 'To Plan' })
      expect(screen.queryByRole('button', { name: 'Complete “Party”' })).not.toBeInTheDocument()
    })

    it('look completed once they are over, and say so', async () => {
      blocksData.listForDay.mockResolvedValue([past])
      await open('/calendar?date=2020-01-06')

      const button = await screen.findByRole('button', { name: /^Party/ })
      // Completed blocks are grayed out by default
      expect(boxOf(button)).toHaveClass('grayscale')
      fireEvent.click(button)
      const dialog = await screen.findByRole('dialog', { name: 'Edit block' })
      expect(
        within(dialog).getByText(/This is over, so it counts as completed/),
      ).toBeInTheDocument()
      expect(blocksData.patch).not.toHaveBeenCalled()
    })

    it('still to come keep their normal look', async () => {
      blocksData.listForDay.mockResolvedValue([
        { ...party, start_date: '2999-01-07', end_date: '2999-01-07' },
      ])
      await open('/calendar?date=2999-01-07')

      expect(boxOf(await screen.findByRole('button', { name: /^Party/ }))).not.toHaveClass(
        'grayscale',
      )
    })
  })
})

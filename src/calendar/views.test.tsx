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

const stamps = { created_at: '', updated_at: '', user_id: 'u' }
const block = (id: string, title: string, date: string, changes: object = {}) => ({
  id,
  title,
  type_id: 'tasks',
  description: '',
  priority_id: null,
  habit_direction: null,
  start_date: date,
  end_date: date,
  start_time: '09:00:00',
  end_time: '10:00:00',
  time_zone: 'UTC',
  status: null,
  pane_position: null,
  parent_id: null,
  tag_ids: [],
  category_ids: [],
  recurrence_kind: 'none',
  recurrence_rule: null,
  repeat_until: null,
  completion_kind: 'simple',
  goal_amount: null,
  goal_unit: null,
  ...stamps,
  ...changes,
})

const dentist = block('a', 'Dentist', '2026-12-07')
const call = block('b', 'Call mum', '2026-12-07', { start_time: '11:00:00', end_time: '11:30:00' })
const plants = block('c', 'Water plants', '2026-12-07', { start_time: null, end_time: null })
const lunch = block('d', 'Lunch', '2026-12-07', { start_time: '12:00:00', end_time: '13:00:00' })
const trip = block('e', 'Trip', '2026-12-10', {
  end_date: '2026-12-11',
  start_time: null,
  end_time: null,
  type_id: 'events',
})
const gym = block('g', 'Gym', '2026-12-14', {
  type_id: 'habits',
  recurrence_kind: 'schedule',
  recurrence_rule: 'FREQ=WEEKLY;BYDAY=MO',
  occurrences: [],
})
const all = [dentist, call, plants, lunch, trip, gym]

/** Matches where the screen is wide, or never */
function screenIs(wide: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    ...lightDevice(),
    matches: wide && query.includes('min-width'),
  }))
}

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))

afterEach(() => {
  vi.useRealTimers()
})

describe('calendar views', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    // The Backlog under the Daily view
    blocksData.listOverdue.mockResolvedValue([])
    blocksData.listForRange.mockResolvedValue([])
    // The fixtures are around a Monday that has to be in the future, whatever day it is
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 3, 12))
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
    templatesData.types.list.mockResolvedValue([
      type('tasks', 'Tasks'),
      type('habits', 'Habits'),
      type('events', 'Events'),
    ])
    templatesData.priorities.list.mockResolvedValue([])
    templatesData.tags.list.mockResolvedValue([])
    templatesData.categories.list.mockResolvedValue([
      { id: 'health', name: 'Health', color: 'green' },
    ])
    templatesData.frequencies.list.mockResolvedValue([])
    blocksData.listForRange.mockResolvedValue(all)
    blocksData.listForDay.mockResolvedValue([])
    blocksData.list.mockResolvedValue([])
    blocksData.listSubBlocks.mockResolvedValue([])
    blocksData.directory.mockResolvedValue([])
    blocksData.patch.mockResolvedValue(undefined)
    blocksData.create.mockResolvedValue(undefined)
    relationsData.list.mockResolvedValue([])
  })

  describe('monthly', () => {
    async function open() {
      renderApp('/calendar?view=monthly&date=2026-12-07')
      await screen.findByRole('list', { name: 'December 2026' })
      await vi.waitFor(() => expect(blocksData.listForRange).toHaveBeenCalled())
    }

    const cell = (date: string) =>
      within(document.querySelector<HTMLElement>(`[data-date="${date}"]`)!)

    it('loads the whole weeks of the month', async () => {
      await open()

      expect(blocksData.listForRange).toHaveBeenCalledWith('2026-11-30', '2027-01-03')
    })

    it('starts weeks on the chosen day', async () => {
      settingsData.getSettings.mockResolvedValue({ ...testSettings, weekStartsOn: 'sunday' })
      await open()

      await vi.waitFor(() =>
        expect(blocksData.listForRange).toHaveBeenCalledWith('2026-11-29', '2027-01-02'),
      )
    })

    it('shows up to three blocks on a day, untimed first, and how many more', async () => {
      await open()
      await cell('2026-12-07').findByText('Water plants')

      const titles = cell('2026-12-07')
        .getAllByRole('button')
        .map((button) => button.textContent)
        .filter((text) => /Water|Dentist|Call|Lunch/.test(text ?? ''))
      expect(titles).toHaveLength(3)
      expect(titles[0]).toBe('Water plants')
      expect(titles[1]).toContain('Dentist')
      expect(cell('2026-12-07').getByRole('button', { name: '+1 more' })).toBeInTheDocument()
    })

    it('shows a block on every day it covers, and a repeating one on each of its days', async () => {
      await open()

      expect(await cell('2026-12-10').findByText('Trip')).toBeInTheDocument()
      expect(cell('2026-12-11').getByText('Trip')).toBeInTheDocument()
      for (const date of ['2026-12-14', '2026-12-21', '2026-12-28']) {
        expect(cell(date).getByText('Gym')).toBeInTheDocument()
      }
      expect(cell('2026-12-07').queryByText('Gym')).not.toBeInTheDocument()
    })

    it('adds a block with a date and no time when a day is clicked', async () => {
      await open()
      await cell('2026-12-07').findByText('Dentist')

      fireEvent.click(document.querySelector('[data-date="2026-12-16"]')!)

      const dialog = within(await screen.findByRole('dialog', { name: 'New block' }))
      expect(dialog.getByLabelText('Start date')).toHaveValue('2026-12-16')
      expect(dialog.getByLabelText('Start time')).toHaveValue('')
      fireEvent.change(dialog.getByLabelText('Title'), { target: { value: 'Taxes' } })
      fireEvent.click(dialog.getByRole('button', { name: 'Add block' }))

      await vi.waitFor(() =>
        expect(blocksData.create).toHaveBeenCalledWith(
          expect.objectContaining({
            startDate: '2026-12-16',
            startTime: null,
            endDate: '2026-12-16',
          }),
        ),
      )
    })

    it('opens a block, without adding one', async () => {
      await open()

      fireEvent.click(await cell('2026-12-07').findByRole('button', { name: /Dentist/ }))

      const dialog = await screen.findByRole('dialog', { name: 'Edit block' })
      expect(within(dialog).getByLabelText('Title')).toHaveValue('Dentist')
    })

    it('opens a day in the Daily view from its number or "+n more"', async () => {
      await open()
      await cell('2026-12-07').findByText('Dentist')

      click(/^Open .*December 10, 2026/)

      expect(await screen.findByRole('button', { name: 'Daily' })).toHaveAttribute(
        'aria-pressed',
        'true',
      )
      await vi.waitFor(() => expect(blocksData.listForDay).toHaveBeenCalledWith('2026-12-10'))
    })

    it('moves between months', async () => {
      await open()

      click('Next month')

      expect(await screen.findByRole('list', { name: 'January 2027' })).toBeInTheDocument()
    })

    it('names the parent of a sub-block', async () => {
      blocksData.listForRange.mockResolvedValue([{ ...dentist, parent_id: 'p' }])
      blocksData.directory.mockResolvedValue([{ id: 'p', title: 'Health day', parent_id: null }])
      await open()

      expect(await cell('2026-12-07').findByText('in Health day')).toBeInTheDocument()
    })

    it('shows dots on phones, and lists the day tapped below', async () => {
      screenIs(false)
      await open()
      await vi.waitFor(() => expect(cell('2026-12-07').getAllByTestId('dot')).toHaveLength(3))
      const below = within(screen.getByRole('region', { name: 'Selected day' }))
      expect(below.getByText('Lunch')).toBeInTheDocument()

      fireEvent.click(document.querySelector('[data-date="2026-12-10"]')!)

      const next = within(await screen.findByRole('region', { name: 'Selected day' }))
      expect(await next.findByText('Trip')).toBeInTheDocument()
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
  })

  describe('agenda', () => {
    async function open() {
      renderApp('/calendar?view=agenda&date=2026-12-07')
      await screen.findByRole('region', { name: /December 7, 2026/ })
    }

    const dates = () =>
      screen
        .getAllByRole('heading', { level: 2 })
        .map((heading) => heading.textContent?.replace(/^\w+, /, ''))

    it('lists 30 days by date, leaving out empty ones', async () => {
      await open()

      expect(blocksData.listForRange).toHaveBeenCalledWith('2026-12-07', '2027-01-05')
      expect(dates().slice(0, 4)).toEqual([
        'December 7, 2026',
        'December 10, 2026',
        'December 11, 2026',
        'December 14, 2026',
      ])
      const first = within(screen.getByRole('region', { name: /December 7, 2026/ }))
      expect(first.getByRole('button', { name: /^Dentist/ })).toHaveTextContent(/9:00.*Tasks/)
      expect(first.getByRole('button', { name: /^Water plants/ })).toHaveTextContent(
        'No Fixed Schedule',
      )
    })

    it('chooses blocks with shift and click, and archives them', async () => {
      await open()
      const first = within(screen.getByRole('region', { name: /December 7, 2026/ }))

      fireEvent.click(first.getByRole('button', { name: /^Dentist/ }), { shiftKey: true })
      const bar = screen.getByRole('toolbar', { name: 'Chosen blocks' })
      expect(within(bar).getByText('1 chosen')).toBeInTheDocument()
      // A tap while choosing chooses, and does not open the block
      fireEvent.click(first.getByRole('button', { name: /^Water plants/ }))
      expect(within(bar).getByText('2 chosen')).toBeInTheDocument()
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

      fireEvent.click(within(bar).getByRole('button', { name: 'Archive' }))

      await vi.waitFor(() => expect(blocksData.archive).toHaveBeenCalledTimes(2))
      expect(screen.queryByRole('toolbar', { name: 'Chosen blocks' })).not.toBeInTheDocument()
    })

    it('shows more days on request', async () => {
      await open()

      click('Show more')

      await vi.waitFor(() =>
        expect(blocksData.listForRange).toHaveBeenCalledWith('2026-12-07', '2027-02-04'),
      )
    })

    it('leaves out the types switched off, and remembers them', async () => {
      await open()
      expect(screen.getAllByText('Gym').length).toBeGreaterThan(0)

      click('Habits')

      expect(screen.queryByText('Gym')).not.toBeInTheDocument()
      expect(screen.getByText('Dentist')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Habits' })).toHaveAttribute(
        'aria-pressed',
        'false',
      )
      expect(JSON.parse(localStorage.getItem('agenda-hidden-types')!)).toEqual(['habits'])
    })

    it('completes a block, for its day when it repeats', async () => {
      blocksData.listForRange.mockResolvedValue([gym, dentist])
      blocksData.saveOccurrence.mockResolvedValue(undefined)
      await open()

      fireEvent.click(screen.getAllByRole('button', { name: 'Complete “Gym”' })[0]!)

      await vi.waitFor(() =>
        expect(blocksData.saveOccurrence).toHaveBeenCalledWith(
          'g',
          { on: '2026-12-14', at: '00:00' },
          { status: 'completed' },
        ),
      )
    })

    it('follows the status settings', async () => {
      settingsData.getSettings.mockResolvedValue({ ...testSettings, cancelledDisplay: 'hide' })
      blocksData.listForRange.mockResolvedValue([dentist, { ...call, status: 'cancelled' }])
      await open()
      await vi.waitFor(() => expect(screen.queryByText('Call mum')).not.toBeInTheDocument())

      fireEvent.click(screen.getByRole('button', { name: 'Show finished block tabs' }))
      fireEvent.click(screen.getByRole('button', { name: 'Skipped & cancelled' }))

      expect(screen.getByText('Call mum')).toBeInTheDocument()
    })

    it('says when there is nothing', async () => {
      blocksData.listForRange.mockResolvedValue([])
      renderApp('/calendar?view=agenda&date=2026-12-07')

      expect(await screen.findByText('Nothing in these 30 days.')).toBeInTheDocument()
    })
  })

  describe('weekly', () => {
    async function open() {
      renderApp('/calendar?view=weekly&date=2026-12-09')
      await screen.findByRole('region', { name: 'Hours' })
    }

    const column = (date: string) =>
      within(document.querySelector<HTMLElement>(`[data-day="${date}"]`)!)
    const unfixed = (name: RegExp) => within(screen.getByRole('list', { name }))

    it('draws an all-day block lasting several days as one bar across them', async () => {
      blocksData.listForRange.mockResolvedValue([
        {
          ...dentist,
          id: 'trip',
          title: 'Trip',
          start_date: '2026-12-10',
          end_date: '2026-12-11',
          start_time: '00:00:00',
          end_time: '23:59:00',
        },
      ])
      await open()

      const bar = within(await screen.findByRole('list', { name: 'All day' })).getAllByText('Trip')
      expect(bar).toHaveLength(1)
      expect(bar[0]!.closest('li')).toHaveStyle({ gridColumn: '4 / 6' })
      // Not also under the day headings
      for (const list of screen.getAllByRole('list', { name: /No Fixed Schedule on/ })) {
        expect(within(list).queryByText('Trip')).toBeNull()
      }
    })

    it('shows the seven days of the week, from Monday', async () => {
      await open()

      expect(blocksData.listForRange).toHaveBeenCalledWith('2026-12-07', '2026-12-13')
      expect(screen.getAllByTestId('day-grid').map((item) => item.dataset.day)).toEqual([
        '2026-12-07',
        '2026-12-08',
        '2026-12-09',
        '2026-12-10',
        '2026-12-11',
        '2026-12-12',
        '2026-12-13',
      ])
    })

    it('starts the week on the chosen day', async () => {
      settingsData.getSettings.mockResolvedValue({ ...testSettings, weekStartsOn: 'sunday' })
      await open()

      await vi.waitFor(() =>
        expect(blocksData.listForRange).toHaveBeenCalledWith('2026-12-06', '2026-12-12'),
      )
    })

    it('puts timed blocks on their day, and untimed ones in the row above', async () => {
      await open()

      expect(
        await column('2026-12-07').findByRole('button', { name: /^Dentist/ }),
      ).toBeInTheDocument()
      expect(column('2026-12-08').queryByRole('button', { name: /^Dentist/ })).toBeNull()
      expect(unfixed(/No Fixed Schedule on .*December 7/).getByText('Water plants')).toBeVisible()
      expect(unfixed(/No Fixed Schedule on .*December 10/).getByText('Trip')).toBeVisible()
      expect(unfixed(/No Fixed Schedule on .*December 11/).getByText('Trip')).toBeVisible()
    })

    it('completes a block from the row above', async () => {
      await open()

      fireEvent.click(await screen.findByRole('button', { name: 'Complete “Water plants”' }))

      await vi.waitFor(() =>
        expect(blocksData.patch).toHaveBeenCalledWith('c', { status: 'completed' }),
      )
    })

    it('adds a block on the day and time clicked', async () => {
      await open()
      await screen.findByRole('button', { name: /^Dentist/ })

      fireEvent.click(document.querySelector('[data-day="2026-12-12"]')!, { clientY: 14 * 56 })

      const dialog = within(await screen.findByRole('dialog', { name: 'New block' }))
      expect(dialog.getByLabelText('Start date')).toHaveValue('2026-12-12')
      expect(dialog.getByLabelText('Start time')).toHaveValue('14:00')
    })

    it('opens a block, and a day in the Daily view', async () => {
      await open()
      fireEvent.click(await screen.findByRole('button', { name: /^Dentist/ }))
      expect(await screen.findByRole('dialog', { name: 'Edit block' })).toBeInTheDocument()
      click('Close')

      click(/^Open .*December 11, 2026/)

      await vi.waitFor(() => expect(blocksData.listForDay).toHaveBeenCalledWith('2026-12-11'))
    })

    it('moves between weeks', async () => {
      await open()

      click('Next week')

      await vi.waitFor(() =>
        expect(blocksData.listForRange).toHaveBeenCalledWith('2026-12-14', '2026-12-20'),
      )
    })
  })
})

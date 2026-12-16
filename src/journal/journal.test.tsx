import { fireEvent, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { toDay } from '@/calendar/dates'
import {
  account,
  blocksData,
  journalData,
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
vi.mock('@/data/journal', async () => (await import('../test/mockData')).journalData)
vi.mock('@/data/blocks', async () => {
  const mocks = await import('../test/mockData')
  return { blocks: mocks.blocksData, relations: mocks.relationsData }
})

const today = toDay(new Date())
const metric = (id: string, name: string, kind: string, changes: object = {}) => ({
  id,
  name,
  kind,
  rating_max: null,
  unit: null,
  icon: '',
  is_default: false,
  ...changes,
})
const mood = metric('m', 'Mood', 'rating', { rating_max: 5, icon: 'smile' })
const weight = metric('w', 'Weight', 'number', { unit: 'kg' })
const headache = metric('h', 'Headache', 'yes_no')

async function card(name: string, path = '/journal') {
  renderApp(path)
  return within(await screen.findByRole('listitem', { name }))
}

describe('Journal', () => {
  const { metricEntries } = metricsData

  beforeEach(() => {
    vi.resetAllMocks()
    // The Backlog under the Daily view
    blocksData.listOverdue.mockResolvedValue([])
    blocksData.listForRange.mockResolvedValue([])
    vi.stubGlobal('matchMedia', lightDevice)
    account.watchSession.mockImplementation((onChange) => {
      onChange(session)
      return () => {}
    })
    account.getProfile.mockResolvedValue({ name: 'Sam', username: 'sam' })
    settingsData.getSettings.mockResolvedValue(testSettings)
    templatesData.metrics.list.mockResolvedValue([mood, weight, headache])
    metricEntries.listForDay.mockResolvedValue([])
    for (const list of ['tags', 'categories', 'types', 'priorities', 'frequencies'] as const) {
      templatesData[list].list.mockResolvedValue([])
    }
    templatesData.types.list.mockResolvedValue([
      { id: 'habits', name: 'Habits', description: '', is_default: true },
    ])
    blocksData.listByType.mockResolvedValue([])
    blocksData.listProgress.mockResolvedValue([])
    blocksData.directory.mockResolvedValue([])
    journalData.journalEntries.get.mockResolvedValue(null)
    journalData.journalEntries.save.mockResolvedValue(undefined)
    journalData.journalEntries.remove.mockResolvedValue(undefined)
    localStorage.clear()
    metricEntries.save.mockResolvedValue(undefined)
    metricEntries.remove.mockResolvedValue(undefined)
  })

  it('records a rating, a number and a yes or no', async () => {
    const rating = await card('Mood')
    fireEvent.click(rating.getByRole('button', { name: '4 of 5' }))
    await vi.waitFor(() => expect(metricEntries.save).toHaveBeenCalledWith('m', today, 4, ''))

    const number = within(screen.getByRole('listitem', { name: 'Weight' }))
    fireEvent.change(number.getByLabelText('Weight value'), { target: { value: '61.5' } })
    fireEvent.click(number.getByRole('button', { name: 'Save' }))
    await vi.waitFor(() => expect(metricEntries.save).toHaveBeenCalledWith('w', today, 61.5, ''))

    fireEvent.click(
      within(screen.getByRole('listitem', { name: 'Headache' })).getByRole('button', {
        name: 'No',
      }),
    )
    await vi.waitFor(() => expect(metricEntries.save).toHaveBeenCalledWith('h', today, 0, ''))
  })

  it('shows what a day holds, saves a note, and takes a value away', async () => {
    metricEntries.listForDay.mockResolvedValue([
      { metric_id: 'm', logged_on: '2026-12-01', value: 2, note: 'Tired', updated_at: 'a' },
    ])
    const rating = await card('Mood', '/journal?date=2026-12-01')

    expect(metricEntries.listForDay).toHaveBeenCalledWith('2026-12-01')
    expect(rating.getByRole('button', { name: '2 of 5' })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.change(rating.getByLabelText('Mood note'), { target: { value: 'Very tired' } })
    fireEvent.click(rating.getByRole('button', { name: 'Save note' }))
    await vi.waitFor(() =>
      expect(metricEntries.save).toHaveBeenCalledWith('m', '2026-12-01', 2, 'Very tired'),
    )

    fireEvent.click(rating.getByRole('button', { name: '2 of 5' }))
    await vi.waitFor(() => expect(metricEntries.remove).toHaveBeenCalledWith('m', '2026-12-01'))
  })

  it('records a choice, and keeps a removed one until another is chosen', async () => {
    const feeling = metric('f', 'Feeling', 'choice', {
      options: [
        { id: 1, label: 'Happy', color: 'amber' },
        { id: 2, label: 'Sad', color: 'blue' },
        { id: 3, label: 'Bored', color: 'gray', removed: true },
      ],
    })
    templatesData.metrics.list.mockResolvedValue([feeling])
    metricEntries.listForDay.mockResolvedValue([
      { metric_id: 'f', logged_on: today, value: 3, note: '', updated_at: 'a' },
    ])
    const choice = await card('Feeling')

    expect(choice.queryByRole('button', { name: 'Bored' })).not.toBeInTheDocument()
    expect(choice.getByRole('button', { name: 'Removed option' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    fireEvent.click(choice.getByRole('button', { name: 'Sad' }))
    await vi.waitFor(() => expect(metricEntries.save).toHaveBeenCalledWith('f', today, 2, ''))
  })

  it('asks for a number', async () => {
    const number = await card('Weight')

    fireEvent.click(number.getByRole('button', { name: 'Save' }))

    expect(number.getByRole('alert')).toHaveTextContent('Enter a number')
    expect(metricEntries.save).not.toHaveBeenCalled()
  })

  describe('entries', () => {
    const { journalEntries } = journalData
    const path = '/journal?date=2026-12-01'
    const written = {
      id: 'e',
      entry_date: '2026-12-01',
      title: 'Monday',
      body: 'A good day',
      color: 'pink',
      updated_at: 'a',
    }

    async function editor() {
      renderApp(path)
      return within(await screen.findByRole('region', { name: 'Journal entry' }))
    }
    const body = (scope: ReturnType<typeof within>) => scope.getByLabelText(/^Entry for/)

    it('saves on leaving the text, with the chosen color', async () => {
      const entry = await editor()

      fireEvent.click(entry.getByRole('button', { name: 'Green' }))
      fireEvent.change(body(entry), { target: { value: 'Went for a walk' } })
      fireEvent.blur(body(entry))

      await vi.waitFor(() =>
        expect(journalEntries.save).toHaveBeenLastCalledWith('2026-12-01', {
          title: '',
          body: 'Went for a walk',
          color: 'green',
        }),
      )
      await vi.waitFor(() => expect(entry.getByRole('status')).toHaveTextContent('Saved'))
      expect(localStorage.getItem('journal-draft:2026-12-01')).toBeNull()
    })

    it('shows the day’s entry, and puts the time into it', async () => {
      journalEntries.get.mockResolvedValue(written)
      const entry = await editor()
      expect(body(entry)).toHaveValue('A good day')

      fireEvent.click(entry.getByRole('button', { name: 'Add time' }))

      expect((body(entry) as HTMLTextAreaElement).value).toMatch(/^A good day\n\d{1,2}:\d{2}.* – $/)
    })

    it('keeps writing on the device when it can’t be saved', async () => {
      journalEntries.save.mockRejectedValue(new Error('offline'))
      const entry = await editor()

      fireEvent.change(body(entry), { target: { value: 'Unsent' } })
      fireEvent.blur(body(entry))

      await vi.waitFor(() => expect(entry.getByRole('status')).toHaveTextContent('Not saved yet'))
      expect(localStorage.getItem('journal-draft:2026-12-01')).toContain('Unsent')
      expect(entry.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
    })

    it('removes an entry emptied of writing, and deletes on request', async () => {
      journalEntries.get.mockResolvedValue(written)
      const entry = await editor()

      fireEvent.click(entry.getByRole('button', { name: 'Delete entry' }))
      fireEvent.click(entry.getByRole('button', { name: 'Confirm delete' }))

      await vi.waitFor(() => expect(journalEntries.remove).toHaveBeenCalledWith('2026-12-01'))
      expect(body(entry)).toHaveValue('')
      expect(journalEntries.save).not.toHaveBeenCalled()
    })

    it('lists entries, and opens one in its day', async () => {
      journalEntries.latest.mockResolvedValue([written])
      renderApp('/journal?view=list')

      const list = within(await screen.findByRole('list', { name: 'Entries' }))
      fireEvent.click(list.getByRole('button', { name: /A good day/ }))

      expect(await screen.findByRole('region', { name: 'Journal entry' })).toBeInTheDocument()
      expect(journalEntries.get).toHaveBeenCalledWith('2026-12-01')
    })

    it('marks the days with an entry on the calendar', async () => {
      journalEntries.between.mockResolvedValue([written])
      renderApp('/journal?view=calendar&date=2026-12-15')

      const days = await screen.findAllByRole('button', { name: /has an entry/ })

      expect(days).toHaveLength(1)
      expect(days[0]).toHaveTextContent('1')
    })
  })
})

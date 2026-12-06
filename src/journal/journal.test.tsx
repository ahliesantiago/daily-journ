import { fireEvent, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { toDay } from '@/calendar/dates'
import { account, metricsData, settingsData, templatesData, testSettings } from '../test/mockData'
import { lightDevice, renderApp, session } from '../test/renderApp'

vi.mock('@/data/account', async () => (await import('../test/mockData')).account)
vi.mock('@/data/supabase', async () => (await import('../test/mockData')).database)
vi.mock('@/data/templates', async () => (await import('../test/mockData')).templatesData)
vi.mock('@/data/settings', async () => (await import('../test/mockData')).settingsData)
vi.mock('@/data/metrics', async () => (await import('../test/mockData')).metricsData)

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
    vi.stubGlobal('matchMedia', lightDevice)
    account.watchSession.mockImplementation((onChange) => {
      onChange(session)
      return () => {}
    })
    account.getProfile.mockResolvedValue({ name: 'Sam', username: 'sam' })
    settingsData.getSettings.mockResolvedValue(testSettings)
    templatesData.metrics.list.mockResolvedValue([mood, weight, headache])
    metricEntries.listForDay.mockResolvedValue([])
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

  it('asks for a number', async () => {
    const number = await card('Weight')

    fireEvent.click(number.getByRole('button', { name: 'Save' }))

    expect(number.getByRole('alert')).toHaveTextContent('Enter a number')
    expect(metricEntries.save).not.toHaveBeenCalled()
  })
})

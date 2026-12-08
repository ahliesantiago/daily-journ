import { fireEvent, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { toDay } from '@/calendar/dates'
import {
  account,
  blocksData,
  journalData,
  metricsData,
  relationsData,
  settingsData,
  templatesData,
  testSettings,
} from '../test/mockData'
import { lightDevice, renderApp, session } from '../test/renderApp'
import { greeting } from './greeting'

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

const metric = (id: string, name: string, icon: string) => ({
  id,
  name,
  icon,
  kind: 'yes_no',
  rating_max: null,
  unit: null,
})

const largeScreen = () => ({ ...lightDevice(), matches: true })

describe('greeting', () => {
  const morning = new Date(2026, 11, 7, 8)

  it('is for the time of day, or a general one', () => {
    expect(greeting('Sam', morning, 0)).toBe('Good morning, Sam')
    expect(greeting('Sam', new Date(2026, 11, 7, 13), 0.2)).toBe('Good afternoon, Sam')
    expect(greeting('Sam', new Date(2026, 11, 7, 2), 0.2)).toBe('Good evening, Sam')
    expect(greeting('Sam', morning, 0.5)).toBe('Welcome, Sam')
    expect(greeting('Sam', morning, 0.999)).toBe('Hi there, Sam')
  })

  it('does without a name until there is one', () => {
    expect(greeting(undefined, morning, 0)).toBe('Good morning')
  })
})

describe('Dashboard', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    // The Backlog under the Daily view
    blocksData.listOverdue.mockResolvedValue([])
    blocksData.listForRange.mockResolvedValue([])
    localStorage.clear()
    vi.stubGlobal('matchMedia', lightDevice)
    vi.spyOn(Math, 'random').mockReturnValue(0.5)
    account.watchSession.mockImplementation((onChange) => {
      onChange(session)
      return () => {}
    })
    account.getProfile.mockResolvedValue({ name: 'Sam', username: 'sam' })
    settingsData.getSettings.mockResolvedValue(testSettings)
    for (const list of ['tags', 'categories', 'types', 'priorities', 'frequencies'] as const) {
      templatesData[list].list.mockResolvedValue([])
    }
    templatesData.types.list.mockResolvedValue([
      { id: 'habits', name: 'Habits', description: '', is_default: true },
    ])
    templatesData.metrics.list.mockResolvedValue([
      metric('h', 'Headache', 'thermometer'),
      metric('p', 'Period', 'droplet'),
    ])
    metricsData.metricEntries.listForDay.mockResolvedValue([])
    journalData.journalEntries.get.mockResolvedValue(null)
    blocksData.listByType.mockResolvedValue([])
    blocksData.listProgress.mockResolvedValue([])
    blocksData.listForDay.mockResolvedValue([])
    blocksData.listFloating.mockResolvedValue([])
    blocksData.listSubBlocks.mockResolvedValue([])
    blocksData.list.mockResolvedValue([])
    blocksData.directory.mockResolvedValue([])
    relationsData.list.mockResolvedValue([])
  })

  async function open() {
    renderApp('/')
    return within(await screen.findByRole('region', { name: 'Today’s metrics' }))
  }

  it('greets by name, with today’s metrics, journal and habits', async () => {
    await open()

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Welcome, Sam' }),
    ).toBeInTheDocument()
    expect(await screen.findByRole('region', { name: 'Journal entry' })).toBeInTheDocument()
    expect(await screen.findByText('No habits on this day.')).toBeInTheDocument()
    expect(journalData.journalEntries.get).toHaveBeenCalledWith(toDay(new Date()))
  })

  it('leaves the hours out on a phone', async () => {
    await open()

    expect(screen.queryByRole('region', { name: 'Day overview' })).not.toBeInTheDocument()
    expect(blocksData.listForDay).not.toHaveBeenCalled()
  })

  it('shows today in hours on a large screen, with a way to the Calendar', async () => {
    vi.stubGlobal('matchMedia', largeScreen)
    await open()

    const overview = within(screen.getByRole('region', { name: 'Day overview' }))
    expect(await overview.findByTestId('day-grid')).toBeInTheDocument()
    expect(overview.getByRole('link', { name: 'Open calendar' })).toBeInTheDocument()
    expect(overview.queryByRole('button', { name: 'Next day' })).not.toBeInTheDocument()
  })

  it('goes through the metrics one at a time', async () => {
    const panel = await open()
    expect(await panel.findByRole('listitem', { name: 'Headache' })).toBeInTheDocument()

    fireEvent.click(panel.getByRole('button', { name: 'Next metric' }))
    expect(panel.getByRole('listitem', { name: 'Period' })).toBeInTheDocument()
    fireEvent.click(panel.getByRole('button', { name: 'Next metric' }))
    expect(panel.getByRole('listitem', { name: 'Headache' })).toBeInTheDocument()
  })

  it('switches to a grid for this visit, without saving it', async () => {
    const panel = await open()
    await panel.findByRole('listitem', { name: 'Headache' })

    fireEvent.click(panel.getByRole('button', { name: 'Show as grid' }))
    expect(panel.queryByRole('listitem')).not.toBeInTheDocument()
    fireEvent.click(panel.getByRole('button', { name: 'Period' }))

    expect(panel.getByRole('listitem', { name: 'Period' })).toBeInTheDocument()
    expect(settingsData.saveSettings).not.toHaveBeenCalled()
  })

  it('starts as the settings say, marking what is filled in', async () => {
    settingsData.getSettings.mockResolvedValue({ ...testSettings, metricsView: 'grid' })
    metricsData.metricEntries.listForDay.mockResolvedValue([{ metric_id: 'h', value: 1 }])
    const panel = await open()

    expect(await panel.findByRole('button', { name: 'Headache, filled in' })).toBeInTheDocument()
  })
})

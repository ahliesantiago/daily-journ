import { fireEvent, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { account, settingsData, templatesData, testSettings } from '../test/mockData'
import { lightDevice, renderApp, session } from '../test/renderApp'

vi.mock('@/data/account', async () => (await import('../test/mockData')).account)
vi.mock('@/data/supabase', async () => (await import('../test/mockData')).database)
vi.mock('@/data/settings', async () => (await import('../test/mockData')).settingsData)
vi.mock('@/data/templates', async () => (await import('../test/mockData')).templatesData)

describe('Settings', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    localStorage.clear()
    delete document.documentElement.dataset.color
    vi.stubGlobal('matchMedia', lightDevice)
    account.watchSession.mockImplementation((onChange) => {
      onChange(session)
      return () => {}
    })
    account.getProfile.mockResolvedValue({ name: 'Sam', username: 'sam' })
    settingsData.getSettings.mockResolvedValue(testSettings)
    settingsData.saveSettings.mockResolvedValue(undefined)
    for (const list of ['tags', 'categories', 'types', 'priorities', 'frequencies'] as const) {
      templatesData[list].list.mockResolvedValue([])
    }
  })

  async function open() {
    renderApp('/settings')
    return screen.findByLabelText('Default block duration (minutes)')
  }

  describe('default block duration', () => {
    it('shows and saves it', async () => {
      const input = await open()
      expect(input).toHaveValue(30)

      fireEvent.change(input, { target: { value: '45' } })
      fireEvent.click(screen.getByRole('button', { name: 'Save' }))

      await vi.waitFor(() =>
        expect(settingsData.saveSettings).toHaveBeenCalledWith({ defaultDurationMinutes: 45 }),
      )
      expect(await screen.findByRole('status')).toHaveTextContent('Saved')
    })

    it.each([
      ['2', 'Use at least 5 minutes'],
      ['2000', 'Use 1440 minutes (24 hours) or fewer'],
      ['', 'Enter a number of minutes'],
    ])('rejects %j', async (value, message) => {
      const input = await open()

      fireEvent.change(input, { target: { value } })
      fireEvent.click(screen.getByRole('button', { name: 'Save' }))

      expect(await screen.findByText(message)).toBeInTheDocument()
      expect(settingsData.saveSettings).not.toHaveBeenCalled()
    })
  })

  describe('theme color', () => {
    it('changes the color at once, remembers it here and saves it', async () => {
      await open()

      fireEvent.click(screen.getByRole('radio', { name: 'Teal' }))

      expect(document.documentElement.dataset.color).toBe('teal')
      expect(localStorage.getItem('theme-color')).toBe('teal')
      await vi.waitFor(() =>
        expect(settingsData.saveSettings).toHaveBeenCalledWith({ themeColor: 'teal' }),
      )
    })

    it('starts on the saved color and offers every theme', async () => {
      settingsData.getSettings.mockResolvedValue({ ...testSettings, themeColor: 'rose' })
      await open()

      expect(screen.getByRole('radio', { name: 'Rose' })).toBeChecked()
      expect(
        screen.getAllByRole('radio', { name: /^(Blue|Teal|Violet|Rose|Amber|Green)$/ }),
      ).toHaveLength(6)
    })

    it('follows a color saved from another device', async () => {
      settingsData.getSettings.mockResolvedValue({ ...testSettings, themeColor: 'violet' })
      await open()

      await vi.waitFor(() => expect(document.documentElement.dataset.color).toBe('violet'))
    })

    it('shows a problem saving the color', async () => {
      settingsData.saveSettings.mockRejectedValue(new Error('Could not save'))
      await open()

      fireEvent.click(screen.getByRole('radio', { name: 'Green' }))

      expect(await screen.findByRole('alert')).toHaveTextContent('Could not save')
    })
  })

  describe('completed, skipped and cancelled blocks', () => {
    it('starts with the chosen defaults', async () => {
      await open()

      expect(screen.getByLabelText('Completed blocks')).toHaveValue('gray_out')
      expect(screen.getByLabelText('Skipped blocks')).toHaveValue('cross_out')
      expect(screen.getByLabelText('Cancelled blocks')).toHaveValue('gray_out')
    })

    it('saves each choice on its own', async () => {
      await open()

      fireEvent.change(screen.getByLabelText('Cancelled blocks'), { target: { value: 'hide' } })

      await vi.waitFor(() =>
        expect(settingsData.saveSettings).toHaveBeenCalledWith({ cancelledDisplay: 'hide' }),
      )
      expect(settingsData.saveSettings).toHaveBeenCalledTimes(1)
    })

    it('says where a hidden block can be found', async () => {
      await open()

      expect(screen.getByText(/you can still find it on the Blocks page/)).toBeInTheDocument()
    })

    it('starts sub-blocks collapsed, and applies a new choice to every parent', async () => {
      localStorage.setItem('sub-blocks', '{"p":false}')
      await open()
      const select = screen.getByLabelText('Sub-blocks start')
      expect(select).toHaveValue('collapsed')

      fireEvent.change(select, { target: { value: 'expanded' } })

      expect(localStorage.getItem('sub-blocks')).toBe('{}')
      await vi.waitFor(() =>
        expect(settingsData.saveSettings).toHaveBeenCalledWith({ subblocksCollapsed: false }),
      )
    })

    it('starts weeks on Monday, and saves another day', async () => {
      await open()
      const select = screen.getByLabelText('Week starts on')
      expect(select).toHaveValue('monday')

      fireEvent.change(select, { target: { value: 'sunday' } })

      await vi.waitFor(() =>
        expect(settingsData.saveSettings).toHaveBeenCalledWith({ weekStartsOn: 'sunday' }),
      )
    })

    it('previews the choice', async () => {
      settingsData.getSettings.mockResolvedValue({ ...testSettings, completedDisplay: 'hide' })
      renderApp('/settings')
      const select = await screen.findByLabelText('Completed blocks')
      const row = select.parentElement!

      expect(within(row).getByText('Not shown in the Daily view')).toBeInTheDocument()
    })

    it('shows a problem saving a choice', async () => {
      settingsData.saveSettings.mockRejectedValue(new Error('Could not save'))
      await open()

      fireEvent.change(screen.getByLabelText('Skipped blocks'), { target: { value: 'keep' } })

      expect(await screen.findByRole('alert')).toHaveTextContent('Could not save')
    })
  })

  it('chooses how the Dashboard’s metrics start', async () => {
    await open()

    fireEvent.click(screen.getByLabelText('A grid of icons'))

    await vi.waitFor(() =>
      expect(settingsData.saveSettings).toHaveBeenCalledWith({ metricsView: 'grid' }),
    )
  })

  it('chooses what the matrix counts as important and urgent', async () => {
    templatesData.priorities.list.mockResolvedValue([
      { id: 'high', name: 'High', position: 1, is_none: false },
      { id: 'med', name: 'Medium', position: 2, is_none: false },
      { id: 'low', name: 'Low', position: 3, is_none: false },
      { id: 'none', name: 'None', position: 4, is_none: true },
    ])
    await open()

    // The first two start out important
    expect(await screen.findByLabelText('Medium')).toBeChecked()
    expect(screen.getByLabelText('Low')).not.toBeChecked()
    fireEvent.click(screen.getByLabelText('Low'))
    await vi.waitFor(() =>
      expect(settingsData.saveSettings).toHaveBeenCalledWith({
        matrixImportant: expect.arrayContaining(['high', 'med', 'low']),
      }),
    )

    fireEvent.change(screen.getByLabelText('Urgent when dated within (days)'), {
      target: { value: '5' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save days' }))
    await vi.waitFor(() =>
      expect(settingsData.saveSettings).toHaveBeenCalledWith({ matrixUrgentDays: 5 }),
    )
  })
})

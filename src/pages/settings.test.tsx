import { fireEvent, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { account, settingsData } from '../test/mockData'
import { lightDevice, renderApp, session } from '../test/renderApp'

vi.mock('@/data/account', async () => (await import('../test/mockData')).account)
vi.mock('@/data/supabase', async () => (await import('../test/mockData')).database)
vi.mock('@/data/settings', async () => (await import('../test/mockData')).settingsData)

describe('Settings', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.stubGlobal('matchMedia', lightDevice)
    account.watchSession.mockImplementation((onChange) => {
      onChange(session)
      return () => {}
    })
    account.getProfile.mockResolvedValue({ name: 'Sam', username: 'sam' })
    settingsData.getSettings.mockResolvedValue({ defaultDurationMinutes: 30 })
  })

  async function open() {
    renderApp('/settings')
    return screen.findByLabelText('Default block duration (minutes)')
  }

  it('shows and saves the default block duration', async () => {
    settingsData.saveDefaultDuration.mockResolvedValue(undefined)
    const input = await open()
    expect(input).toHaveValue(30)

    fireEvent.change(input, { target: { value: '45' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    await vi.waitFor(() => expect(settingsData.saveDefaultDuration).toHaveBeenCalledWith(45))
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
    expect(settingsData.saveDefaultDuration).not.toHaveBeenCalled()
  })
})

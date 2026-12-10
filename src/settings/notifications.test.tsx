import { fireEvent, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { pushState, sendTest, turnOff, turnOn } from '@/notifications/push'
import { account, settingsData, templatesData, testSettings } from '../test/mockData'
import { lightDevice, renderApp, session } from '../test/renderApp'

vi.mock('@/data/account', async () => (await import('../test/mockData')).account)
vi.mock('@/data/supabase', async () => (await import('../test/mockData')).database)
vi.mock('@/data/settings', async () => (await import('../test/mockData')).settingsData)
vi.mock('@/data/templates', async () => (await import('../test/mockData')).templatesData)
vi.mock('@/notifications/push', () => ({
  pushState: vi.fn(),
  turnOn: vi.fn(),
  turnOff: vi.fn(),
  sendTest: vi.fn(),
}))

const state = vi.mocked(pushState)

describe('Notifications settings', () => {
  beforeEach(() => {
    vi.resetAllMocks()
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

  const open = () => renderApp('/settings')
  const toggle = () => screen.findByRole('checkbox', { name: 'Notifications on this device' })

  it('turns notifications on for this device, then offers a test', async () => {
    state.mockResolvedValueOnce('off').mockResolvedValue('on')
    vi.mocked(turnOn).mockResolvedValue(undefined)
    vi.mocked(sendTest).mockResolvedValue(undefined)
    open()

    const box = await toggle()
    expect(box).not.toBeChecked()
    expect(screen.queryByRole('button', { name: 'Send a test' })).toBeNull()
    fireEvent.click(box)

    expect(await screen.findByText('Notifications are on for this device')).toBeInTheDocument()
    expect(turnOn).toHaveBeenCalled()
    await vi.waitFor(() => expect(screen.getByRole('checkbox')).toBeChecked())
    fireEvent.click(screen.getByRole('button', { name: 'Send a test' }))
    expect(await screen.findByText(/Test sent/)).toBeInTheDocument()
  })

  it('turns them off', async () => {
    state.mockResolvedValueOnce('on').mockResolvedValue('off')
    vi.mocked(turnOff).mockResolvedValue(undefined)
    open()

    fireEvent.click(await toggle())

    expect(await screen.findByText('Notifications are off for this device')).toBeInTheDocument()
    expect(turnOff).toHaveBeenCalled()
  })

  it('shows why they can’t be turned on', async () => {
    vi.mocked(turnOn).mockRejectedValue(new Error('Notifications weren’t allowed'))
    state.mockResolvedValue('off')
    open()

    fireEvent.click(await toggle())

    expect(await screen.findByRole('alert')).toHaveTextContent('Notifications weren’t allowed')
  })

  it.each([
    ['install', /Add to Home Screen/],
    ['blocked', /Notifications are blocked/],
    ['unsupported', /can’t show notifications/],
  ] as const)('explains a device that is %s', async (value, text) => {
    state.mockResolvedValue(value)
    open()

    expect(await screen.findByText(text)).toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { name: 'Notifications on this device' })).toBeNull()
  })

  it('saves when reminders come and how long snoozing waits', async () => {
    state.mockResolvedValue('off')
    open()

    const reminder = await screen.findByLabelText('Remind me before timed blocks (minutes)')
    expect(reminder).toHaveValue(10)
    fireEvent.change(reminder, { target: { value: '15' } })
    fireEvent.change(screen.getByLabelText('Snooze for (minutes)'), { target: { value: '5' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save reminder times' }))

    await vi.waitFor(() =>
      expect(settingsData.saveSettings).toHaveBeenCalledWith({
        reminderMinutes: 15,
        snoozeMinutes: 5,
      }),
    )
  })

  it('turns this device off when signing out', async () => {
    state.mockResolvedValue('on')
    vi.mocked(turnOff).mockResolvedValue(undefined)
    account.signOut.mockResolvedValue(undefined)
    open()

    fireEvent.click(await screen.findByRole('button', { name: 'Sign out' }))

    await vi.waitFor(() => expect(account.signOut).toHaveBeenCalled())
    expect(turnOff).toHaveBeenCalled()
  })
})

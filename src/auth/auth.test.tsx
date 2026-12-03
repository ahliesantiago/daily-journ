import { fireEvent, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { account, settingsData } from '../test/mockData'
import { lightDevice, renderApp, session } from '../test/renderApp'

vi.mock('@/data/account', async () => (await import('../test/mockData')).account)
vi.mock('@/data/settings', async () => (await import('../test/mockData')).settingsData)
vi.mock('@/data/supabase', async () => (await import('../test/mockData')).database)

function signedInAs(value: typeof session | null) {
  account.watchSession.mockImplementation((onChange) => {
    onChange(value)
    return () => {}
  })
}

function type(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
}

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

describe('first launch', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.stubGlobal('matchMedia', lightDevice)
    signedInAs(null)
    account.isSetupComplete.mockResolvedValue(false)
  })

  it('shows the setup screen on any address', async () => {
    renderApp('/calendar')

    expect(await screen.findByRole('heading', { name: 'Set up your account' })).toBeInTheDocument()
    expect(screen.getByText('This can be an alias')).toBeInTheDocument()
  })

  it('creates the account from the details entered', async () => {
    account.createAccount.mockResolvedValue({ needsConfirmation: true })
    renderApp('/')
    await screen.findByLabelText('Your name')

    type('Your name', ' Sam ')
    type('Username', 'Sam.One')
    type('Email', 'user@example.com')
    type('Password', 'long-password')
    type('Confirm password', 'long-password')
    click('Create account')

    expect(await screen.findByRole('heading', { name: 'Check your email' })).toBeInTheDocument()
    expect(account.createAccount).toHaveBeenCalledWith({
      name: 'Sam',
      username: 'sam.one',
      email: 'user@example.com',
      password: 'long-password',
    })
  })

  it('rejects details that are not valid', async () => {
    renderApp('/')
    await screen.findByLabelText('Your name')

    type('Username', 'not valid')
    click('Create account')

    expect(screen.getByText('Enter a name')).toBeInTheDocument()
    expect(screen.getByText(/Use 3 to 30 letters/)).toBeInTheDocument()
    expect(screen.getByText('Enter a password')).toBeInTheDocument()
    expect(account.createAccount).not.toHaveBeenCalled()
  })
})

describe('signed out', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.stubGlobal('matchMedia', lightDevice)
    signedInAs(null)
    account.isSetupComplete.mockResolvedValue(true)
  })

  it('shows only the sign-in screen, with no way to sign up', async () => {
    renderApp('/settings')

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
    expect(screen.queryByText(/sign up|create account/i)).not.toBeInTheDocument()
  })

  it('shows why a sign-in failed', async () => {
    account.signIn.mockRejectedValue(new Error('Wrong email, username or password'))
    renderApp('/')
    await screen.findByLabelText('Password')

    type('Email or username', 'sam')
    type('Password', 'wrong')
    click('Sign in')

    expect(await screen.findByRole('alert')).toHaveTextContent('Wrong email, username or password')
    expect(account.signIn).toHaveBeenCalledWith('sam', 'wrong')
  })

  it('sends a password reset link', async () => {
    account.requestPasswordReset.mockResolvedValue(undefined)
    renderApp('/')
    fireEvent.click(await screen.findByRole('link', { name: 'Forgot password?' }))

    type('Email', 'user@example.com')
    click('Send reset link')

    expect(await screen.findByRole('status')).toHaveTextContent('a reset link is on its way')
    expect(account.requestPasswordReset).toHaveBeenCalledWith('user@example.com')
  })

  it('explains an expired reset link', async () => {
    renderApp('/reset-password')

    expect(await screen.findByRole('heading', { name: 'Link not valid' })).toBeInTheDocument()
  })
})

describe('account changes', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.stubGlobal('matchMedia', lightDevice)
    signedInAs(session)
    account.getProfile.mockResolvedValue({ name: 'Sam', username: 'sam' })
    settingsData.getSettings.mockResolvedValue({ defaultDurationMinutes: 30 })
  })

  it('needs the current password', async () => {
    account.verifyPassword.mockRejectedValue(new Error('Wrong current password'))
    renderApp('/settings')
    await screen.findByDisplayValue('Sam')

    fireEvent.change(screen.getAllByLabelText('Current password')[0]!, {
      target: { value: 'wrong' },
    })
    click('Save name and username')

    expect(await screen.findByRole('alert')).toHaveTextContent('Wrong current password')
    expect(account.saveProfile).not.toHaveBeenCalled()
  })

  it('saves a new name after checking the password', async () => {
    renderApp('/settings')
    await screen.findByDisplayValue('Sam')

    type('Your name', 'Alias')
    fireEvent.change(screen.getAllByLabelText('Current password')[0]!, {
      target: { value: 'right' },
    })
    click('Save name and username')

    await vi.waitFor(() =>
      expect(account.saveProfile).toHaveBeenCalledWith({ name: 'Alias', username: 'sam' }),
    )
    expect(account.verifyPassword).toHaveBeenCalledWith('user@example.com', 'right')
  })
})

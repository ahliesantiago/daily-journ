import { fireEvent, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { account } from './test/mockData'
import { lightDevice, renderApp, session } from './test/renderApp'

vi.mock('@/data/account', async () => (await import('./test/mockData')).account)
vi.mock('@/data/supabase', async () => (await import('./test/mockData')).database)

async function renderSignedIn(path: string) {
  renderApp(path)
  await screen.findByRole('navigation', { name: 'Sidebar' })
}

function linkNames(navigationName: string) {
  const navigation = screen.getByRole('navigation', { name: navigationName })
  return within(navigation)
    .getAllByRole('link')
    .map((link) => link.textContent)
}

describe('App', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.classList.remove('dark')
    vi.stubGlobal('matchMedia', lightDevice)
    account.watchSession.mockImplementation((onChange) => {
      onChange(session)
      return () => {}
    })
    account.getProfile.mockResolvedValue({ name: 'Sam', username: 'sam' })
  })

  it('lists every page in the sidebar', async () => {
    await renderSignedIn('/')

    expect(linkNames('Sidebar')).toEqual([
      'Dashboard',
      'Calendar',
      'Blocks',
      'Habits',
      'Goals & Projects',
      'Templates',
      'Journal',
      'Metrics',
      'Statistics',
      'Settings',
    ])
  })

  it('keeps every page behind the menu button for small screens', async () => {
    await renderSignedIn('/')
    expect(screen.queryByRole('navigation', { name: 'Menu' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Menu' }))
    expect(linkNames('Menu')).toEqual([
      'Dashboard',
      'Calendar',
      'Blocks',
      'Habits',
      'Goals & Projects',
      'Templates',
      'Journal',
      'Metrics',
      'Statistics',
      'Settings',
    ])

    // Choosing a page closes the menu
    const menu = within(screen.getByRole('navigation', { name: 'Menu' }))
    fireEvent.click(menu.getByRole('link', { name: 'Journal' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Journal' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Menu' })).not.toBeInTheDocument()
  })

  it('opens a page from the Dashboard grid', async () => {
    await renderSignedIn('/')

    const grid = await screen.findByRole('navigation', { name: 'All pages' })
    fireEvent.click(within(grid).getByRole('link', { name: 'Journal' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Journal' })).toBeInTheDocument()
  })

  it('sends unknown addresses to the Dashboard', async () => {
    await renderSignedIn('/missing')

    expect(await screen.findByRole('navigation', { name: 'All pages' })).toBeInTheDocument()
  })

  it('switches to dark mode and remembers it', async () => {
    await renderSignedIn('/settings')

    fireEvent.click(await screen.findByRole('button', { name: 'Dark' }))

    expect(document.documentElement).toHaveClass('dark')
    expect(localStorage.getItem('theme')).toBe('dark')
  })
})

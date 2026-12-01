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
      'Blocks',
      'Calendar',
      'Planning',
      'Journal',
      'Templates',
      'Settings',
    ])
  })

  it('limits the bottom navigation to five pages', async () => {
    await renderSignedIn('/')

    expect(linkNames('Bottom')).toEqual(['Home', 'Blocks', 'Calendar', 'Templates', 'Settings'])
  })

  it('opens a page from the Dashboard grid', async () => {
    await renderSignedIn('/')

    const grid = screen.getByRole('navigation', { name: 'All pages' })
    fireEvent.click(within(grid).getByRole('link', { name: 'Journal' }))

    expect(screen.getByRole('heading', { level: 1, name: 'Journal' })).toBeInTheDocument()
  })

  it('sends unknown addresses to the Dashboard', async () => {
    await renderSignedIn('/missing')

    expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
  })

  it('switches to dark mode and remembers it', async () => {
    await renderSignedIn('/settings')

    fireEvent.click(screen.getByRole('button', { name: 'Dark' }))

    expect(document.documentElement).toHaveClass('dark')
    expect(localStorage.getItem('theme')).toBe('dark')
  })
})

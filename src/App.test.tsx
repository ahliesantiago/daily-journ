import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from './App'

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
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
    // jsdom has no matchMedia. This stands in for a device set to light mode
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    }))
  })

  it('lists every page in the sidebar', () => {
    renderAt('/')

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

  it('limits the bottom navigation to five pages', () => {
    renderAt('/')

    expect(linkNames('Bottom')).toEqual(['Home', 'Blocks', 'Calendar', 'Templates', 'Settings'])
  })

  it('opens a page from the Dashboard grid', () => {
    renderAt('/')

    const grid = screen.getByRole('navigation', { name: 'All pages' })
    fireEvent.click(within(grid).getByRole('link', { name: 'Journal' }))

    expect(screen.getByRole('heading', { level: 1, name: 'Journal' })).toBeInTheDocument()
  })

  it('sends unknown addresses to the Dashboard', () => {
    renderAt('/missing')

    expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
  })

  it('switches to dark mode and remembers it', () => {
    renderAt('/settings')

    fireEvent.click(screen.getByRole('button', { name: 'Dark' }))

    expect(document.documentElement).toHaveClass('dark')
    expect(localStorage.getItem('theme')).toBe('dark')
  })
})

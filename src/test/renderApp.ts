import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import { createElement } from 'react'
import { MemoryRouter } from 'react-router'
import { App } from '@/App'

export const session = { user: { email: 'user@example.com' } }

export function renderApp(path: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(MemoryRouter, { initialEntries: [path] }, createElement(App)),
    ),
  )
}

/** jsdom has no matchMedia. This stands in for a device set to light mode */
export const lightDevice = () => ({
  matches: false,
  addEventListener: () => {},
  removeEventListener: () => {},
})

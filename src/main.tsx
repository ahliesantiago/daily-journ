import { QueryClient } from '@tanstack/react-query'
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { App } from './App'
import { keepFor, persistOptions } from './data/cache'
import './index.css'
import { watchInstall } from './pwa/install'

watchInstall()

const root = document.getElementById('root')
if (!root) throw new Error('Root element not found')

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Live sync refetches whatever changes, on any device, so data loaded in the last few
      // minutes isn't loaded again just for opening its page or coming back to the app
      staleTime: 5 * 60_000,
      // Kept in memory as long as on the device, so all of it is there to keep
      gcTime: keepFor,
    },
  },
})

createRoot(root).render(
  <StrictMode>
    <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </PersistQueryClientProvider>
  </StrictMode>,
)

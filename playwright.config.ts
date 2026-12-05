import { defineConfig, devices } from '@playwright/test'

const baseURL = 'http://localhost:4173'
const supabaseURL = 'http://supabase.test'
const isCI = Boolean(process.env.CI)

export default defineConfig({
  testDir: './e2e',
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  reporter: isCI ? [['github'], ['html', { open: 'never' }]] : 'list',
  // The service worker would hide requests from the made-up database. e2e/pwa.spec.ts allows it
  use: { baseURL, trace: 'on-first-retry', serviceWorkers: 'block' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: 'pnpm build && pnpm preview --port 4173 --strictPort',
    url: baseURL,
    reuseExistingServer: !isCI,
    // A made-up database address. The tests answer its requests themselves
    env: {
      VITE_SUPABASE_URL: supabaseURL,
      VITE_SUPABASE_PUBLISHABLE_KEY: 'test-key',
    },
  },
})

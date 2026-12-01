import { vi } from 'vitest'

/** Stands in for `src/data/account`, so tests run without a database */
export const account = {
  watchSession: vi.fn(),
  isSetupComplete: vi.fn(),
  createAccount: vi.fn(),
  signIn: vi.fn(),
  signOut: vi.fn(),
  requestPasswordReset: vi.fn(),
  setPassword: vi.fn(),
  verifyPassword: vi.fn(),
  changeEmail: vi.fn(),
  getProfile: vi.fn(),
  saveProfile: vi.fn(),
}

export const database = {
  isConfigured: true,
  getSupabase: () => {
    const channel = { on: () => channel, subscribe: () => channel }
    return { channel: () => channel, removeChannel: () => {} }
  },
}

import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister'
import { del, get, set } from 'idb-keyval'

/**
 * The last data the app loaded, kept on this device so it opens straight to it, then checks for
 * anything newer. Only what was loaded from the database is kept, never a change still saving.
 * It is deleted on signing out, and a new build of the app starts without it
 */
const key = 'daily-journ-data'

/** How long kept data is still shown on opening */
export const keepFor = 7 * 24 * 60 * 60_000

export const persister = createAsyncStoragePersister({
  storage: {
    getItem: async (name) => (await get<string>(name)) ?? null,
    setItem: (name, value: string) => set(name, value),
    removeItem: (name) => del(name),
  },
  key,
  // Writes at most once a second, however much loads
  throttleTime: 1000,
})

export const persistOptions = { persister, maxAge: keepFor, buster: __BUILD_ID__ }

/** Deletes the kept data, such as on signing out. Without storage, as in some private windows, there is none */
export async function forgetKept() {
  try {
    await del(key)
  } catch {
    // Nothing was kept
  }
}

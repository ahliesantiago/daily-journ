import type { EntryFields } from '@/data/journal'

/**
 * What has been typed but not yet saved is also kept on the device, so that losing the
 * connection or closing the app doesn't lose it
 */

const prefix = 'journal-draft:'

export function readDraft(day: string): EntryFields | null {
  try {
    const saved = localStorage.getItem(prefix + day)
    return saved ? (JSON.parse(saved) as EntryFields) : null
  } catch {
    return null
  }
}

export function writeDraft(day: string, fields: EntryFields) {
  try {
    localStorage.setItem(prefix + day, JSON.stringify(fields))
  } catch {
    // Storage can be unavailable. Saving to the database still happens
  }
}

export function clearDraft(day: string) {
  try {
    localStorage.removeItem(prefix + day)
  } catch {
    // Nothing was kept
  }
}

/** For signing out: nothing written stays behind on the device */
export function clearDrafts() {
  try {
    Object.keys(localStorage)
      .filter((key) => key.startsWith(prefix))
      .forEach((key) => localStorage.removeItem(key))
  } catch {
    // Nothing was kept
  }
}

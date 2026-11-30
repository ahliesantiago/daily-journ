export type ThemePreference = 'light' | 'dark' | 'system'

// The storage key and rules are repeated in the script in index.html
const storageKey = 'theme'

export const darkQuery = '(prefers-color-scheme: dark)'

export function readPreference(): ThemePreference {
  try {
    const saved = localStorage.getItem(storageKey)
    return saved === 'light' || saved === 'dark' ? saved : 'system'
  } catch {
    return 'system'
  }
}

export function savePreference(preference: ThemePreference) {
  try {
    localStorage.setItem(storageKey, preference)
  } catch {
    // Storage can be unavailable, so the choice lasts until the page is closed
  }
}

export function applyTheme(preference: ThemePreference) {
  const dark = preference === 'dark' || (preference === 'system' && matchMedia(darkQuery).matches)
  document.documentElement.classList.toggle('dark', dark)
}

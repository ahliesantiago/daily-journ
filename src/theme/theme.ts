export type ThemePreference = 'light' | 'dark' | 'system'

// The storage key and rules are repeated in the script in index.html
const storageKey = 'theme'

export type ThemeColor = 'blue' | 'teal' | 'violet' | 'rose' | 'amber' | 'green'

/**
 * The color themes. `hue` is only for the swatches: the themes themselves are in
 * src/index.css, under the same names. Keep the two in step
 */
export const themeColors: { value: ThemeColor; label: string; hue: number }[] = [
  { value: 'blue', label: 'Blue', hue: 258 },
  { value: 'teal', label: 'Teal', hue: 195 },
  { value: 'violet', label: 'Violet', hue: 295 },
  { value: 'rose', label: 'Rose', hue: 5 },
  { value: 'amber', label: 'Amber', hue: 65 },
  { value: 'green', label: 'Green', hue: 150 },
]

// The storage key is repeated in the script in index.html
const colorStorageKey = 'theme-color'

export function readColor(): ThemeColor {
  try {
    const saved = localStorage.getItem(colorStorageKey)
    return themeColors.find((color) => color.value === saved)?.value ?? 'blue'
  } catch {
    return 'blue'
  }
}

export function saveColor(color: ThemeColor) {
  try {
    localStorage.setItem(colorStorageKey, color)
  } catch {
    // Storage can be unavailable, so the choice lasts until the page is closed
  }
}

export function applyColor(color: ThemeColor) {
  document.documentElement.dataset.color = color
}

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

// The backgrounds in src/index.css, as the status bar needs them. Repeated in index.html
const statusBarColors = { light: '#f8fafd', dark: '#0d141f' }

export function applyTheme(preference: ThemePreference) {
  const dark = preference === 'dark' || (preference === 'system' && matchMedia(darkQuery).matches)
  document.documentElement.classList.toggle('dark', dark)
  // The phone's status bar follows the app's background
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', dark ? statusBarColors.dark : statusBarColors.light)
}

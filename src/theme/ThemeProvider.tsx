import { useEffect, useState, type ReactNode } from 'react'
import {
  applyTheme,
  darkQuery,
  readPreference,
  savePreference,
  type ThemePreference,
} from './theme'
import { ThemeContext } from './themeContext'

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState(readPreference)

  useEffect(() => {
    applyTheme(preference)

    // Follows the device when it switches between light and dark
    const query = matchMedia(darkQuery)
    const onChange = () => applyTheme(preference)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [preference])

  function setPreference(next: ThemePreference) {
    savePreference(next)
    setPreferenceState(next)
  }

  return <ThemeContext value={{ preference, setPreference }}>{children}</ThemeContext>
}

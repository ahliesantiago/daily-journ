import { useEffect, useState, type ReactNode } from 'react'
import {
  applyColor,
  applyTheme,
  darkQuery,
  readColor,
  readPreference,
  saveColor,
  savePreference,
  type ThemeColor,
  type ThemePreference,
} from './theme'
import { ThemeContext } from './themeContext'

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState(readPreference)
  const [color, setColorState] = useState(readColor)

  useEffect(() => applyColor(color), [color])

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

  function setColor(next: ThemeColor) {
    saveColor(next)
    setColorState(next)
  }

  return (
    <ThemeContext value={{ preference, setPreference, color, setColor }}>{children}</ThemeContext>
  )
}

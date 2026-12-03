import { createContext } from 'react'
import type { ThemeColor, ThemePreference } from './theme'

export interface ThemeContextValue {
  preference: ThemePreference
  setPreference: (preference: ThemePreference) => void
  color: ThemeColor
  setColor: (color: ThemeColor) => void
}

export const ThemeContext = createContext<ThemeContextValue | null>(null)

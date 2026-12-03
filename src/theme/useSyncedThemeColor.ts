import { useEffect } from 'react'
import { useSettings } from '@/data/useSettings'
import { useTheme } from './useTheme'

/**
 * Keeps this device on the theme color saved in the settings, so a change made on
 * another device shows up here. Use it once, while a user is signed in
 */
export function useSyncedThemeColor() {
  const saved = useSettings().data?.themeColor
  const { color, setColor } = useTheme()

  useEffect(() => {
    if (saved && saved !== color) setColor(saved)
  }, [saved, color, setColor])
}

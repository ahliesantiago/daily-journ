import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { defaultSettings, getSettings, saveSettings, type Settings } from './settings'

export function useSettings() {
  return useQuery({ queryKey: ['settings'], queryFn: getSettings })
}

/** Saves settings, showing the new choice right away and going back if it can't be saved */
export function useChangeSettings() {
  const queryClient = useQueryClient()
  const [error, setError] = useState('')

  async function change(changes: Partial<Settings>) {
    setError('')
    const current = queryClient.getQueryData<Settings>(['settings']) ?? defaultSettings
    queryClient.setQueryData<Settings>(['settings'], { ...current, ...changes })
    try {
      await saveSettings(changes)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong')
    }
    await queryClient.invalidateQueries({ queryKey: ['settings'] })
  }

  return { change, error }
}

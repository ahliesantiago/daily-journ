import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { blocks, type Block } from '@/data/blocks'
import { defaultSettings } from '@/data/settings'
import { useSettings } from '@/data/useSettings'
import { offerFor, type Target } from './plan'
import { usePlacing } from './usePlacing'

/**
 * Puts one block on a day: another instance of a repeating block or habit, or a date for a
 * one-time block waiting for one. A repeat already on the day asks whether to move that one
 * instead, through `dialog`, which goes to an `AlreadyThereDialog`
 */
export function useAddToDay() {
  const defaultDuration = (useSettings().data ?? defaultSettings).defaultDurationMinutes
  const placing = usePlacing(defaultDuration)
  const queryClient = useQueryClient()
  const [error, setError] = useState('')

  /** Whether it was put there, or 'asked' when it is waiting for an answer about it */
  async function add(block: Block, target: Target): Promise<boolean | 'asked'> {
    setError('')
    try {
      // The day's blocks tell where the block already is on it
      const onDay = await queryClient.fetchQuery({
        queryKey: ['blocks', 'day', target.day],
        queryFn: () => blocks.listForDay(target.day),
      })
      return await placing.place([offerFor(block, onDay, target.day, defaultDuration)], target)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong')
      return false
    }
  }

  return { add, error: error || placing.error, dialog: placing.dialog }
}

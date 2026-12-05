import { useState } from 'react'
import type { TemplateLists } from '@/blocks/useTemplateLists'
import type { Block } from '@/data/blocks'
import { habitTypeOf } from '@/habits/habit'
import { useLogging } from '@/habits/useProgress'

/** Recording amounts from the lists beside the calendar */
export function useCounting(lists: TemplateLists | undefined) {
  const log = useLogging(lists && habitTypeOf(lists.types))
  const [error, setError] = useState('')

  return {
    error,
    record: async (block: Block, day: string, change: { delta: number } | { amount: number }) => {
      setError('')
      try {
        await log(block, day, change)
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : 'Something went wrong')
      }
    },
  }
}

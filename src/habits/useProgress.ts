import { useQuery, useQueryClient } from '@tanstack/react-query'
import { blocks, type Block } from '@/data/blocks'
import type { WeekStart } from '@/data/settings'
import { progressWindow } from './habit'
import { logAmount } from './logging'

/** The amounts recorded around some days, enough to count them over any period */
export function useProgress(first: string, last: string, weekStartsOn: WeekStart) {
  const window = progressWindow(first, last, weekStartsOn)
  return useQuery({
    queryKey: ['block_progress', window.first, window.last],
    queryFn: () => blocks.listProgress(window.first, window.last),
  })
}

/** Records amounts, and reloads what they change: the counts, and which blocks are done */
export function useLogging(habitType: string | undefined) {
  const queryClient = useQueryClient()
  return async (block: Block, day: string, change: { delta: number } | { amount: number }) => {
    await logAmount(block, day, change, habitType)
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['block_progress'] }),
      queryClient.invalidateQueries({ queryKey: ['blocks'] }),
    ])
  }
}

import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import type { BlockStatus } from '@/blocks/statusStyles'
import { blocks } from '@/data/blocks'
import { useChange } from '@/templates/helpers'
import { backlogDays, backlogOf, type BacklogItem } from './backlog'
import { addDays, daysBetween } from './dates'
import { carried } from './follow'
import { useBlockActions } from './useBlockActions'

/**
 * The Backlog: blocks before today that were never marked, with what can be done about them.
 * Habits and blocks that complete by themselves are not in it
 */
export function useBacklog(today: string, defaultDuration: number) {
  const actions = useBlockActions()
  const query = useQuery({
    // Under "blocks", so every change to a block reads it again
    queryKey: ['blocks', 'backlog', today, defaultDuration],
    queryFn: async () => {
      const [oneTime, repeating] = await Promise.all([
        blocks.listOverdue(today),
        blocks.listForRange(addDays(today, -backlogDays), addDays(today, -1)),
      ])
      return backlogOf(oneTime, repeating, today, defaultDuration)
    },
  })
  const items = query.data ?? []
  const [failed, setFailed] = useState('')

  async function attempt(change: () => Promise<unknown>) {
    setFailed('')
    try {
      await change()
    } catch (caught) {
      setFailed(caught instanceof Error ? caught.message : 'Something went wrong')
    }
  }

  const moveUndated = useChange('blocks', async ({ block }: BacklogItem) => {
    const span = block.end_date ? daysBetween(block.start_date!, block.end_date) : null
    await blocks.patch(block.id, {
      start_date: today,
      end_date: span === null ? null : addDays(today, span),
    })
  })

  async function move(item: BacklogItem) {
    const { placement, day } = item
    if (!placement.slot && placement.kind === 'unfixed') return moveUndated(item)
    const subBlocks = items.map((other) => other.block)
    // Its open sub-blocks within its hours go along, as they do when it is dragged
    const followers = carried(
      placement,
      items.filter((other) => other.day === day).map((other) => other.placement),
      subBlocks,
    )
    await actions.drag({
      placement,
      change: {
        days: daysBetween(day, today),
        // A one-time block keeps its time, which moves its date along
        ...(placement.slot ? {} : { start: placement.startMinutes, moved: 0 }),
      },
      scope: 'one',
      followers,
      subBlocks,
    })
  }

  return {
    items,
    error: failed || (query.isError ? query.error.message : ''),
    /** Puts it on today at the same time. Only that day of a repeating block moves */
    moveToToday: (item: BacklogItem) => attempt(() => move(item)),
    /** Skips or cancels it, on the day it was on */
    mark: ({ block, placement }: BacklogItem, status: BlockStatus) =>
      attempt(() => actions.setStatus(block, placement.slot, status)),
  }
}

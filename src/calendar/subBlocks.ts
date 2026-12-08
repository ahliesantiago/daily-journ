import { childrenOf, descendantsOf } from '@/blocks/family'
import type { Block, Slot } from '@/data/blocks'
import { blockStatus } from './events'
import { placementsOnDay } from './occurrences'

/** One thing to mark as completed: a block, or one day of a repeating one */
export interface Target {
  block: Block
  slot: Slot | null
}

/**
 * What inside a block has no status yet on a day. One-time blocks count whatever their date.
 * Repeating ones only for the day shown
 */
export function unfinishedWithin(
  subBlocks: Block[],
  id: string,
  day: string,
  defaultDuration: number,
): Target[] {
  return descendantsOf(subBlocks, id).flatMap((block): Target[] => {
    // Types that complete by themselves are completed by the clock, not by hand
    if (block.auto_completes) return []
    if (block.recurrence_kind === 'none') return block.status ? [] : [{ block, slot: null }]
    return placementsOnDay(block, day, defaultDuration)
      .filter((placement) => placement.slot && !placement.status)
      .map((placement) => ({ block, slot: placement.slot }))
  })
}

/** How many of a block's sub-blocks are completed, as "1/3". Empty without any */
export function progressOf(subBlocks: Block[], id: string, day: string, defaultDuration: number) {
  const children = childrenOf(subBlocks, id)
  if (children.length === 0) return ''
  const done = children.filter((block) => {
    if (block.recurrence_kind === 'none') return blockStatus(block) === 'completed'
    const today = placementsOnDay(block, day, defaultDuration)
    const completed = (placement: (typeof today)[number]) => placement.status === 'completed'
    // A habit is done for the day with any instance done. Other blocks need every repeat
    return (
      today.length > 0 && (block.habit_direction ? today.some(completed) : today.every(completed))
    )
  })
  return `${done.length}/${children.length}`
}

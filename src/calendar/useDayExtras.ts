import type { TemplateLists } from '@/blocks/useTemplateLists'
import type { Block } from '@/data/blocks'
import type { Settings } from '@/data/settings'
import { amountOf, habitTypeOf, shortAmount, timesOnDay, trackingOf } from '@/habits/habit'
import { useProgress } from '@/habits/useProgress'
import { useCollapsed } from './collapsed'
import type { GridItem } from './DayGrid'
import { blockLook } from './look'
import type { Placement } from './occurrences'
import { progressOf } from './subBlocks'
import { useFamily } from './useFamily'

/** Without a priority, a block counts as the least important */
const unranked = 999

/** What the hourly views need to draw blocks: their looks, ranks, families and links */
export function useDayExtras(
  first: string,
  last: string,
  lists: TemplateLists | undefined,
  settings: Settings,
) {
  const family = useFamily(first, last)
  const { isCollapsed, toggle } = useCollapsed(settings.subblocksCollapsed)
  const ranks = new Map(lists?.priorities.map((priority) => [priority.id, priority.position]))

  const look = (block: Block, status: string | null) => blockLook(block, status, lists, settings)
  const parentName = (block: Block) =>
    family.directory.find((entry) => entry.id === block.parent_id)?.title
  const amounts = useProgress(first, last, settings.weekStartsOn)
  const habitType = lists && habitTypeOf(lists.types)
  /** How many sub-blocks are done, how far a counted block has got, and times done over once */
  const progress = (block: Block, day: string) => {
    const tracking = trackingOf(block, habitType)
    const count =
      tracking &&
      shortAmount(
        amountOf(block, amounts.data ?? [], tracking.period, day, settings.weekStartsOn),
        tracking,
      )
    return [
      progressOf(family.subBlocks, block.id, day, settings.defaultDurationMinutes),
      count,
      timesOnDay(block, day, tracking),
    ]
      .filter(Boolean)
      .join(' · ')
  }

  return {
    family,
    look,
    parentName,
    progress,
    isCollapsed,
    onCollapse: toggle,
    related: (a: string, b: string) =>
      family.relations.some(
        ({ block_a, block_b }) =>
          (block_a === a && block_b === b) || (block_a === b && block_b === a),
      ),
    gridItem: (placement: Placement, day: string): GridItem => ({
      placement,
      rank: (placement.block.priority_id && ranks.get(placement.block.priority_id)) || unranked,
      className: look(placement.block, placement.status),
      parentName: parentName(placement.block),
      progress: progress(placement.block, day),
    }),
  }
}

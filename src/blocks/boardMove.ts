import type { Block } from '@/data/blocks'
import type { Group } from './grouping'

/** A card moved to another column that waits to be saved */
export interface PendingMove {
  block: Block
  /** The column it was in when it was picked up */
  from: string
  to: string
}

/** The columns as they will look once the move is saved */
export function withMove(groups: Group[], move: PendingMove | null): Group[] {
  if (!move || move.from === move.to) return groups
  return groups.map((group) => {
    if (group.key === move.from) {
      return { ...group, items: group.items.filter((item) => item.id !== move.block.id) }
    }
    if (group.key === move.to) return { ...group, items: [...group.items, move.block] }
    return group
  })
}

/**
 * Another move of a card that already waits carries on from where it was dropped. Null when it
 * is back in its first column
 */
export function carryOn(current: PendingMove | null, next: PendingMove): PendingMove | null {
  const from = current && current.block.id === next.block.id ? current.from : next.from
  return from === next.to ? null : { block: next.block, from, to: next.to }
}

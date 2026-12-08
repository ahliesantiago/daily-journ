import type { Block } from '@/data/blocks'
import { addDays } from './dates'
import { clock, dayOf, placementsOnDay, type Placement } from './occurrences'

/** How many days back the missed days of repeating blocks are looked for */
export const backlogDays = 30

/** A block, or one day of a repeating block, that is over and was never marked */
export interface BacklogItem {
  key: string
  block: Block
  placement: Placement
  /** The day it was on */
  day: string
}

/** Blocks that are kept elsewhere, or complete by themselves, never wait in the Backlog */
const belongs = (block: Block) => !block.habit_direction && !block.auto_completes

/** The last day a placement reaches */
function lastDayOf(placement: Placement) {
  if (placement.kind === 'timed') {
    // A block ending at midnight is over with the day before
    return dayOf(new Date(placement.from.getTime() + placement.length * 60_000 - 1))
  }
  return addDays(dayOf(placement.from), placement.lastsDays ?? 0)
}

/**
 * What is over and still open, before today: one-time blocks that were never marked, and the
 * days of repeating blocks left open over the last while. The latest first
 */
export function backlogOf(
  oneTime: Block[],
  repeating: Block[],
  today: string,
  defaultDuration: number,
): BacklogItem[] {
  const found = new Map<string, BacklogItem>()

  for (const block of oneTime.filter(belongs)) {
    if (!block.start_date || block.status) continue
    const [placement] = placementsOnDay(block, block.start_date, defaultDuration)
    if (!placement || lastDayOf(placement) >= today) continue
    found.set(placement.key, { key: placement.key, block, placement, day: block.start_date })
  }

  const first = addDays(today, -backlogDays)
  for (const block of repeating.filter(belongs)) {
    if (block.recurrence_kind === 'none') continue
    for (let day = first; day < today; day = addDays(day, 1)) {
      for (const placement of placementsOnDay(block, day, defaultDuration)) {
        if (placement.status || found.has(placement.key)) continue
        // Counted on the day it starts, once it has ended
        if (dayOf(placement.from) !== day || lastDayOf(placement) >= today) continue
        found.set(placement.key, { key: placement.key, block, placement, day })
      }
    }
  }

  const startOf = (item: BacklogItem) =>
    item.placement.kind === 'timed'
      ? item.placement.from.getTime()
      : clock(item.day, null).getTime()
  return [...found.values()].sort((a, b) => startOf(b) - startOf(a))
}

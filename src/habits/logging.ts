import { placementsOnDay } from '@/calendar/occurrences'
import { blocks, type Block } from '@/data/blocks'
import { offerRating } from '@/ratings/prompt'
import { reached, trackingOf, type Tracking } from './habit'
import { setDone, syncParents } from './sync'

/** Records an amount for a block on a day: added to it, or in place of it */
export async function logAmount(
  block: Block,
  day: string,
  change: { delta: number } | { amount: number },
  habitType: string | undefined,
) {
  const total =
    'delta' in change
      ? await blocks.addProgress(block.id, day, change.delta)
      : await blocks.setProgress(block.id, day, change.amount)

  // A daily goal completes the block when reached. Counts over longer periods are only shown
  const tracking: Tracking | null = trackingOf(block, habitType)
  if (tracking && !tracking.negative && tracking.period === 'day') {
    // Read again, as an open dialog may hold the block as it was before earlier taps
    const fresh = await blocks.get(block.id, day)
    const done = reached(total, tracking)
    if (fresh.recurrence_kind === 'none') {
      const before = fresh.status
      await setDone(fresh, day, done)
      // Asked once, on reaching the goal
      if (done && !before) offerRating(block, null)
    } else {
      // The goal marks the habit's standing place, or its only placement. Several instances
      // each keep the tick they were given
      const placements = placementsOnDay(fresh, day, 30)
      const standingPlace = placements.filter((item) => item.everyDay)
      const marks =
        standingPlace.length > 0 ? standingPlace : placements.length === 1 ? placements : []
      const [first] = marks
      for (const { slot, status } of marks) {
        if (!slot) continue
        if (done ? status === null : status === 'completed') {
          const to = done ? ('completed' as const) : null
          await blocks.saveOccurrence(block.id, { on: slot.on, at: slot.at }, { status: to })
        }
      }
      if (done && first?.slot && first.status === null) offerRating(block, first.slot)
    }
  }
  await syncParents(block.parent_id, day)
}

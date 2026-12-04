import { blocks, type Block } from '@/data/blocks'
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
    await setDone(await blocks.get(block.id, day), day, reached(total, tracking))
  }
  await syncParents(block.parent_id, day)
}

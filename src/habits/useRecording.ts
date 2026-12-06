import { offerRating } from '@/ratings/prompt'
import { useChange } from '@/templates/helpers'
import type { Block } from '@/data/blocks'
import { markDone } from './records'
import { syncParents } from './sync'

/** Records that a habit counted in times was done on a day, or takes that back */
export function useRecording() {
  return useChange('blocks', async (block: Block, day: string, done: boolean) => {
    const completed = await markDone(block, day, done)
    if (completed) offerRating(block, completed)
    await syncParents(block.parent_id, day)
  })
}

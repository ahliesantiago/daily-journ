import { blocks } from '@/data/blocks'
import type { BlockDialogState } from './BlockDialog'
import { placementsOnDay } from './occurrences'

/** Loads a block and gives what the dialog needs to show it, as it is on a day */
export async function openBlock(
  id: string,
  day: string,
  defaultDuration: number,
): Promise<BlockDialogState> {
  const block = await blocks.get(id, day)
  const placement = placementsOnDay(block, day, defaultDuration)[0]
  // The day may have details of its own
  return { mode: 'edit', block: placement?.block ?? block, placement }
}

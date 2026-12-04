import { blocks, type Block, type Slot } from '@/data/blocks'
import type { BlockStatus } from '@/blocks/statusStyles'
import { useChange } from '@/templates/helpers'
import type { Action } from './changes'

/** What can be done to a block from the calendar. Each change reloads the lists of blocks */
export function useBlockActions() {
  const patch = useChange('blocks', blocks.patch)
  const saveOccurrence = useChange('blocks', blocks.saveOccurrence)
  const changeSeries = useChange('blocks', blocks.changeSeries)
  const remove = useChange('blocks', blocks.remove)

  return {
    /** For a repeating block, `slot` says which day the status is for */
    setStatus: (block: Block, slot: Slot | null, status: BlockStatus | null) =>
      slot
        ? saveOccurrence(block.id, { on: slot.on, at: slot.at }, { status })
        : patch(block.id, { status }),
    /** Takes away the date. The times stay, ready for a new one */
    postpone: (block: Block) => patch(block.id, { start_date: null, end_date: null }),
    remove: (block: Block) => remove(block.id),
    /** Saves a move, resize or new position */
    apply: (action: Action) => {
      switch (action.kind) {
        case 'block':
          return patch(action.id, action.changes)
        case 'occurrence':
          return saveOccurrence(action.id, action.slot, action.changes)
        case 'series':
          return changeSeries(action.id, action.fromDay, action.changes)
      }
    },
  }
}

import { blocks, type Block, type Slot } from '@/data/blocks'
import type { BlockStatus } from '@/blocks/statusStyles'
import { toDay } from './dates'
import { syncParents } from '@/habits/sync'
import { useChange } from '@/templates/helpers'
import { saveDrag, saveForm, savePostpone } from './moveFamily'
import type { Target } from './subBlocks'

/** What can be done to a block from the calendar. Each change reloads the lists of blocks */
export function useBlockActions() {
  const drag = useChange('blocks', saveDrag)
  const update = useChange('blocks', saveForm)
  const postpone = useChange('blocks', savePostpone)
  const remove = useChange('blocks', blocks.remove)
  const removeTree = useChange('blocks', blocks.removeTree)
  const removeInstance = useChange('blocks', blocks.removeInstance)
  const setStatus = useChange(
    'blocks',
    async (block: Block, slot: Slot | null, status: BlockStatus | null) => {
      if (slot) await blocks.saveOccurrence(block.id, { on: slot.on, at: slot.at }, { status })
      else await blocks.patch(block.id, { status })
      // A parent habit may now be done, or no longer
      await syncParents(block.parent_id, slot?.on ?? block.start_date ?? toDay(new Date()))
    },
  )
  const completeAll = useChange('blocks', async (targets: Target[]) => {
    for (const { block, slot } of targets) {
      if (slot) {
        await blocks.saveOccurrence(block.id, { on: slot.on, at: slot.at }, { status: 'completed' })
      } else await blocks.patch(block.id, { status: 'completed' })
    }
    const [first] = targets
    if (first) {
      await syncParents(
        first.block.parent_id,
        first.slot?.on ?? first.block.start_date ?? toDay(new Date()),
      )
    }
  })

  return {
    /** For a repeating block, `slot` says which day the status is for */
    setStatus,
    /** Takes away the date. The times stay, ready for a new one. Sub-blocks go along */
    postpone,
    /** Saves the form of an existing block. Sub-blocks within its hours go along */
    update,
    /** Saves a move, resize or new position. Sub-blocks inside a moved block go along */
    drag,
    /** Deletes a block. Its sub-blocks stay as ordinary blocks */
    remove: (block: Block) => remove(block.id),
    removeTree: (block: Block) => removeTree(block.id),
    /** Takes an instance that was added by hand off its day */
    removeInstance: (block: Block, slot: Slot) => removeInstance(block.id, slot),
    completeAll,
  }
}

import { blocks, type Block, type Slot } from '@/data/blocks'
import { reminderColumns } from '@/blocks/reminder'
import type { BlockInput } from '@/blocks/schemas'
import type { BlockStatus } from '@/blocks/statusStyles'
import { toDay } from './dates'
import { deleteDays, detachDay, resetDay, saveRepeat } from './editDay'
import { syncParents } from '@/habits/sync'
import { removeWhole } from '@/habits/versions'
import { offerRating } from '@/ratings/prompt'
import { useChange } from '@/templates/helpers'
import { saveDrag, saveForm, savePostpone } from './moveFamily'
import type { Target } from './subBlocks'

/** What can be done to a block from the calendar. Each change reloads the lists of blocks */
export function useBlockActions() {
  const drag = useChange('blocks', saveDrag)
  const update = useChange('blocks', saveForm)
  const postpone = useChange('blocks', savePostpone)
  const remove = useChange('blocks', removeWhole)
  const archive = useChange('blocks', (block: Block, archived: boolean) =>
    blocks.archive(block.id, archived),
  )
  const removeInstance = useChange('blocks', blocks.removeInstance)
  const updateRepeat = useChange('blocks', saveRepeat)
  const removeDays = useChange('blocks', deleteDays)
  const detach = useChange('blocks', detachDay)
  const reset = useChange('blocks', resetDay)
  const setStatus = useChange(
    'blocks',
    async (block: Block, slot: Slot | null, status: BlockStatus | null) => {
      if (slot) await blocks.saveOccurrence(block.id, { on: slot.on, at: slot.at }, { status })
      else await blocks.patch(block.id, { status })
      if (status === 'completed') offerRating(block, slot)
      // A parent habit may now be done, or no longer
      await syncParents(block.parent_id, slot?.on ?? block.start_date ?? toDay(new Date()))
    },
  )
  const setReminder = useChange('blocks', (block: Block, values: BlockInput) =>
    blocks.patch(block.id, reminderColumns(values)),
  )
  const completeAll = useChange('blocks', async (targets: Target[]) => {
    for (const { block, slot } of targets) {
      if (slot) {
        await blocks.saveOccurrence(block.id, { on: slot.on, at: slot.at }, { status: 'completed' })
      } else await blocks.patch(block.id, { status: 'completed' })
    }
    const [first] = targets
    if (first) {
      // Only the block that was completed asks, not what is inside it
      offerRating(first.block, first.slot)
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
    /** Saves the form opened on a day of a repeating block, for as many days as chosen */
    updateRepeat,
    /** Deletes a day of a repeating block, or that day and all after it */
    removeDays,
    /** Makes a day of a repeating block into a block of its own */
    detach,
    /** Takes a day's own changes away */
    reset,
    /** Saves a move, resize or new position. Sub-blocks inside a moved block go along */
    drag,
    /** Deletes a block. Its sub-blocks stay as ordinary blocks */
    remove: (block: Block) => remove(block),
    removeTree: (block: Block) => remove(block, true),
    /** Archives a block, with its sub-blocks and, for a habit, all its parts. `false` restores */
    archive,
    /** Takes an instance that was added by hand off its day */
    removeInstance: (block: Block, slot: Slot) => removeInstance(block.id, slot),
    completeAll,
    /** Changes when a block reminds, on all of its days */
    setReminder,
  }
}

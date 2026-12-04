import { BlockForm } from '@/blocks/BlockForm'
import type { TemplateLists } from '@/blocks/useTemplateLists'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { blocks, type Block } from '@/data/blocks'
import { useChange } from '@/templates/helpers'
import type { Placement } from './occurrences'
import { StatusActions } from './StatusActions'

/** What the dialog is for: a new block starting at a time, or a block to change */
export type BlockDialogState =
  { mode: 'new'; startAt: string } | { mode: 'edit'; block: Block; placement?: Placement }

export function BlockDialog({
  state,
  lists,
  defaultDuration,
  onClose,
}: {
  state: BlockDialogState | null
  lists: TemplateLists | undefined
  defaultDuration: number
  onClose: () => void
}) {
  const create = useChange('blocks', blocks.create)
  const update = useChange('blocks', blocks.update)
  const editing = state?.mode === 'edit' ? state : undefined

  return (
    <Dialog open={state !== null} onOpenChange={(open) => !open && onClose()}>
      {state && (
        <DialogContent
          title={editing ? 'Edit block' : 'New block'}
          description={editing ? 'Change this block or its status' : 'Add a block to the calendar'}
        >
          {!lists ? (
            <p className="text-muted-foreground">Loading…</p>
          ) : (
            <>
              {editing && (
                <StatusActions
                  block={editing.block}
                  placement={editing.placement}
                  lists={lists}
                  onDone={onClose}
                />
              )}
              <BlockForm
                block={editing?.block}
                startAt={state.mode === 'new' ? state.startAt : undefined}
                lists={lists}
                defaultDuration={defaultDuration}
                submitLabel={editing ? 'Save' : 'Add block'}
                onCancel={onClose}
                onSave={async (values) => {
                  if (state.mode === 'edit') await update(state.block.id, values)
                  else await create(values)
                  onClose()
                }}
              />
            </>
          )}
        </DialogContent>
      )}
    </Dialog>
  )
}

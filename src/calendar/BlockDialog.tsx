import { useState } from 'react'
import { BlockForm } from '@/blocks/BlockForm'
import type { TemplateLists } from '@/blocks/useTemplateLists'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { blocks, type Block } from '@/data/blocks'
import { useChange } from '@/templates/helpers'

/** What the dialog is for: a new block starting at a time, or a block to change */
export type BlockDialogState = { mode: 'new'; startAt: string } | { mode: 'edit'; block: Block }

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
  const remove = useChange('blocks', blocks.remove)
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState('')

  async function deleteBlock(block: Block) {
    setError('')
    try {
      await remove(block.id)
      onClose()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong')
    }
  }

  const editing = state?.mode === 'edit' ? state.block : undefined

  return (
    <Dialog
      open={state !== null}
      onOpenChange={(open) => {
        if (!open) {
          setConfirming(false)
          setError('')
          onClose()
        }
      }}
    >
      {state && (
        <DialogContent
          title={editing ? 'Edit block' : 'New block'}
          description={editing ? 'Change this block or delete it' : 'Add a block to the calendar'}
        >
          {!lists ? (
            <p className="text-muted-foreground">Loading…</p>
          ) : (
            <>
              <BlockForm
                block={editing}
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
              {editing && (
                <div className="mt-6 border-t pt-4">
                  {confirming ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm text-muted-foreground">
                        Delete “{editing.title}”? It can't be undone.
                      </span>
                      <Button variant="destructive" size="sm" onClick={() => deleteBlock(editing)}>
                        Confirm delete
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => setConfirming(false)}>
                        Keep it
                      </Button>
                    </div>
                  ) : (
                    <Button variant="outline" onClick={() => setConfirming(true)}>
                      Delete block
                    </Button>
                  )}
                  {error && (
                    <p role="alert" className="mt-2 text-sm text-destructive">
                      {error}
                    </p>
                  )}
                </div>
              )}
            </>
          )}
        </DialogContent>
      )}
    </Dialog>
  )
}

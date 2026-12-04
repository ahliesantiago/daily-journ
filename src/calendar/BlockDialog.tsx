import { useState } from 'react'
import { childrenOf } from '@/blocks/family'
import { BlockForm } from '@/blocks/BlockForm'
import type { TemplateLists } from '@/blocks/useTemplateLists'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { blocks, type Block } from '@/data/blocks'
import { DialogProgress } from '@/habits/DialogProgress'
import { habitTypeOf } from '@/habits/habit'
import { useChange } from '@/templates/helpers'
import { dayOf, timeOf, type Placement } from './occurrences'
import { openBlock } from './openBlock'
import { Relationships } from './Relationships'
import { StatusActions } from './StatusActions'
import { unfinishedWithin } from './subBlocks'
import { useBlockActions } from './useBlockActions'
import { useFamily } from './useFamily'

/** What the dialog is for: a new block, maybe inside another, or a block to change */
export type BlockDialogState =
  | { mode: 'new'; startAt: string; parent?: { id: string; title: string } }
  | { mode: 'edit'; block: Block; placement?: Placement }

interface Props {
  state: BlockDialogState | null
  lists: TemplateLists | undefined
  defaultDuration: number
  /** The day being looked at */
  day: string
  /** Shows another block, or closes the dialog with null */
  onChange: (state: BlockDialogState | null) => void
}

function Content({
  state,
  lists,
  defaultDuration,
  day,
  onChange,
}: Props & { state: BlockDialogState; lists: TemplateLists }) {
  const create = useChange('blocks', blocks.create)
  const actions = useBlockActions()
  const family = useFamily(day)
  const [error, setError] = useState('')
  const editing = state.mode === 'edit' ? state : undefined
  const close = () => onChange(null)

  async function open(id: string) {
    setError('')
    try {
      onChange(await openBlock(id, day, defaultDuration))
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong')
    }
  }

  /** A new sub-block starts when its parent does, if the parent has a time */
  function newSubBlock(block: Block, placement: Placement | undefined) {
    const startAt =
      placement?.kind === 'timed' ? `${dayOf(placement.from)}T${timeOf(placement.from)}` : ''
    onChange({ mode: 'new', startAt, parent: { id: block.id, title: block.title } })
  }

  return (
    <>
      {editing && (
        <StatusActions
          block={editing.block}
          placement={editing.placement}
          lists={lists}
          unfinished={unfinishedWithin(family.subBlocks, editing.block.id, day, defaultDuration)}
          hasSubBlocks={childrenOf(family.directory, editing.block.id).length > 0}
          defaultDuration={defaultDuration}
          onDone={close}
        />
      )}
      {editing && (
        <DialogProgress
          block={editing.block}
          day={editing.placement?.slot?.on ?? day}
          lists={lists}
        />
      )}
      {state.mode === 'new' && state.parent && (
        <p className="mb-4 text-sm text-muted-foreground">Inside “{state.parent.title}”</p>
      )}
      <BlockForm
        block={editing?.block}
        startAt={state.mode === 'new' ? state.startAt : undefined}
        lists={lists}
        defaultDuration={defaultDuration}
        submitLabel={editing ? 'Save' : 'Add block'}
        onCancel={close}
        onSave={async (values) => {
          if (state.mode === 'edit') await actions.update(state.block, values, defaultDuration, day)
          else if (state.parent) await create(values, state.parent.id)
          else await create(values)
          close()
        }}
      />
      {editing && (
        <Relationships
          block={editing.block}
          day={day}
          onOpen={(id) => void open(id)}
          onNewSubBlock={() => newSubBlock(editing.block, editing.placement)}
          habitType={habitTypeOf(lists.types)}
        />
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      )}
    </>
  )
}

export function BlockDialog(props: Props) {
  const { state, lists, onChange } = props
  const editing = state?.mode === 'edit'
  // Starts the contents over for each block shown
  const key = state?.mode === 'edit' ? state.block.id : `new-${state?.parent?.id ?? ''}`

  return (
    <Dialog open={state !== null} onOpenChange={(open) => !open && onChange(null)}>
      {state && (
        <DialogContent
          title={editing ? 'Edit block' : 'New block'}
          description={editing ? 'Change this block or its status' : 'Add a new block'}
        >
          {lists ? (
            <Content key={key} {...props} state={state} lists={lists} />
          ) : (
            <p className="text-muted-foreground">Loading…</p>
          )}
        </DialogContent>
      )}
    </Dialog>
  )
}

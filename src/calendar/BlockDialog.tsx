import { useState } from 'react'
import { childrenOf } from '@/blocks/family'
import { copyOf, copyState, copySubBlocks } from '@/blocks/copy'
import { DuplicateDialog } from '@/blocks/DuplicateDialog'
import { recurrenceOf } from '@/blocks/input'
import type { BlockInput } from '@/blocks/schemas'
import { BlockForm } from '@/blocks/BlockForm'
import type { TemplateLists } from '@/blocks/useTemplateLists'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { blocks, type Block } from '@/data/blocks'
import { DialogProgress } from '@/habits/DialogProgress'
import { habitTypeOf } from '@/habits/habit'
import { RepeatSaveDialog } from '@/habits/RepeatSaveDialog'
import { useRepeatSave } from '@/habits/useRepeatSave'
import { BlockRating } from '@/ratings/BlockRating'
import { AlreadyThereDialog } from '@/planning/AlreadyThereDialog'
import { LinkExisting } from '@/planning/LinkExisting'
import { useAddToDay } from '@/planning/useAddToDay'
import { useChange } from '@/templates/helpers'
import type { Scope } from './changes'
import { addDays } from './dates'
import { daysBetween, instanceBlock, seriesOf } from './dayDetails'
import { changesIn, editScopes, type Edit } from './editDay'
import { blockStatus } from './events'
import { dayOf, timeOf, type Placement } from './occurrences'
import { openBlock } from './openBlock'
import { Relationships } from './Relationships'
import { ScopeDialog } from './ScopeDialog'
import type { Choices } from './shift'
import { StatusActions } from './StatusActions'
import { unfinishedWithin } from './subBlocks'
import { useBlockActions } from './useBlockActions'
import { useFamily } from './useFamily'

/** The block a new one goes inside */
interface NewParent {
  id: string
  title: string
  /** The sub-block is for this one day of it */
  day?: string
  /** The sub-block is on every day of it, and repeats as it does */
  every?: Block
}

/** A sub-block on every day of its parent: it repeats the same way, from the same day */
function repeatingWith(parent: Block, values: BlockInput): BlockInput {
  const start = parent.start_date
  const span =
    values.startDate && values.endDate ? daysBetween(values.startDate, values.endDate) : null
  return {
    ...values,
    recurrence: recurrenceOf(parent),
    repeatUntil: parent.repeat_until,
    startDate: start,
    endDate: start && span !== null ? addDays(start, span) : null,
  }
}

/** What the dialog is for: a new block, maybe inside another, or a block to change */
export type BlockDialogState =
  | {
      mode: 'new'
      startAt: string
      parent?: NewParent
      /** The new block starts as a copy of this one */
      copy?: { source: Block; withSubBlocks: boolean }
      /** Opened from a time or day on the calendar, where an existing block can go instead */
      linkable?: boolean
    }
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
  addToDay,
}: Props & {
  state: BlockDialogState
  lists: TemplateLists
  addToDay: ReturnType<typeof useAddToDay>
}) {
  const create = useChange('blocks', blocks.create)
  const actions = useBlockActions()
  const repeat = useRepeatSave(defaultDuration)
  const family = useFamily(day)
  const [error, setError] = useState('')
  const editing = state.mode === 'edit' ? state : undefined
  const close = () => onChange(null)
  /** The day of a repeating block that was opened, if one was */
  const instance =
    editing?.placement?.slot && editing.block.recurrence_kind !== 'none'
      ? editing.placement
      : undefined
  // A day's form holds that day's dates and times
  const [formBlock] = useState(() => (instance ? instanceBlock(instance) : editing?.block))
  const [saving, setSaving] = useState<{ edit: Edit; choices: Choices } | null>(null)
  const [asking, setAsking] = useState<{ block: Block; placement: Placement } | null>(null)
  const [copying, setCopying] = useState<Block | null>(null)
  const [linking, setLinking] = useState(false)
  const [adding, setAdding] = useState(false)
  const linkable = state.mode === 'new' && state.linkable && !state.parent && !state.copy

  /** Puts an existing block where the new one would have gone */
  async function link(block: Block) {
    if (state.mode !== 'new') return
    const time = state.startAt.slice(11, 16) || null
    setAdding(true)
    // Without a time, a habit takes its usual one
    const done = await addToDay.add(block, {
      day: state.startAt.slice(0, 10),
      time,
      ...(time ? {} : { usual: true }),
    })
    setAdding(false)
    if (done) close()
  }

  async function open(id: string) {
    setError('')
    try {
      onChange(await openBlock(id, day, defaultDuration))
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong')
    }
  }

  /** Starts a new sub-block, for one day of its parent or, with `every`, for all of them */
  function newSubBlock(block: Block, placement: Placement | undefined, every = false) {
    const parent: NewParent = { id: block.id, title: block.title }
    if (every) {
      const series = placement ? seriesOf(placement) : block
      const { start_date: start, start_time: time } = series
      onChange({
        mode: 'new',
        startAt: start ? (time ? `${start}T${time.slice(0, 5)}` : start) : '',
        parent: { ...parent, every: series },
      })
      return
    }
    const timed = placement?.kind === 'timed'
    const date = placement ? dayOf(placement.from) : ''
    onChange({
      mode: 'new',
      startAt: timed ? `${date}T${timeOf(placement.from)}` : placement?.slot ? date : '',
      parent: { ...parent, day: placement?.slot?.on },
    })
  }

  async function addBlock(values: BlockInput, parent: NewParent | undefined) {
    if (!parent) return create(values)
    if (parent.every) {
      return create(repeatingWith(parent.every, values), parent.id, { follows_parent: true })
    }
    if (parent.day && values.recurrence.kind === 'none') {
      return create(values, parent.id, { parent_day: parent.day })
    }
    return create(values, parent.id)
  }

  /** Saves a new block that began as a copy, then copies what was inside the original */
  async function addCopy(values: BlockInput, copy: { source: Block; withSubBlocks: boolean }) {
    const { source } = copy
    const parentId = source.parent_id ?? undefined
    const id = await create(
      values,
      parentId,
      parentId
        ? { parent_day: source.parent_day, follows_parent: source.follows_parent }
        : undefined,
    )
    if (copy.withSubBlocks && id) await copySubBlocks(source.id, id)
  }

  function duplicate(block: Block) {
    const inside = childrenOf(family.directory, block.id).length > 0
    if (inside) setCopying(block)
    else onChange(copyState(block, false))
  }

  async function save(values: BlockInput, initial: BlockInput | undefined) {
    if (state.mode === 'new' && state.copy) await addCopy(values, state.copy)
    else if (state.mode === 'new') await addBlock(values, state.parent)
    else if (instance && initial) {
      const edit = { before: initial, after: values }
      const changes = changesIn(edit)
      const others = changes.details.length || changes.time || changes.date || changes.repeat
      // A reminder is the same on every day, so changing only that asks nothing
      if (changes.reminder && !others) await actions.setReminder(seriesOf(instance), values)
      // A day of a repeating block asks how far its changes reach
      else if (changes.any) return setSaving({ edit, choices: editScopes(instance, edit) })
    } else if (initial && state.block.recurrence_kind !== 'none') {
      // Opened without a day, so it asks how far the changes reach
      await repeat.save(state.block, initial, values, day)
    } else await actions.update(state.block, values, defaultDuration, day)
    close()
  }

  async function saveTo(scope: Scope) {
    const { edit } = saving!
    setSaving(null)
    setError('')
    try {
      await actions.updateRepeat(instance!, edit, scope, defaultDuration)
      close()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong')
    }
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
          subBlocks={family.subBlocks}
          onDuplicate={() => duplicate(editing.block)}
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
      {editing &&
        (editing.placement
          ? editing.placement.status
          : editing.block.recurrence_kind === 'none' && blockStatus(editing.block)) ===
          'completed' && (
          <BlockRating block={editing.block} slot={editing.placement?.slot ?? null} />
        )}
      {state.mode === 'new' && state.copy && (
        <p className="mb-4 text-sm text-muted-foreground">
          A copy of “{state.copy.source.title}”. It isn’t saved until you add it.
        </p>
      )}
      {state.mode === 'new' && state.parent && (
        <p className="mb-4 text-sm text-muted-foreground">Inside “{state.parent.title}”</p>
      )}
      {(error || (linking && addToDay.error)) && (
        <p role="alert" className="mb-3 text-sm text-destructive">
          {error || addToDay.error}
        </p>
      )}
      {linkable && !linking && (
        <Button variant="outline" className="mb-4 w-full" onClick={() => setLinking(true)}>
          Link to an existing block
        </Button>
      )}
      {linking ? (
        <LinkExisting
          day={state.mode === 'new' ? state.startAt.slice(0, 10) : day}
          lists={lists}
          busy={adding}
          onChoose={(block) => void link(block)}
          onBack={() => setLinking(false)}
        />
      ) : (
        <BlockForm
          block={formBlock}
          startFrom={state.mode === 'new' && state.copy ? copyOf(state.copy.source) : undefined}
          startAt={state.mode === 'new' ? state.startAt : undefined}
          repeatsWith={state.mode === 'new' && state.parent?.every ? state.parent.title : undefined}
          onceOnly={
            state.mode === 'new'
              ? Boolean(state.parent?.day)
              : Boolean(state.block.parent_day) && state.block.recurrence_kind === 'none'
          }
          lists={lists}
          defaultDuration={defaultDuration}
          submitLabel={editing ? 'Save' : 'Add block'}
          onCancel={close}
          onSave={save}
        />
      )}
      {editing && (
        <Relationships
          block={editing.block}
          day={day}
          onOpen={(id) => void open(id)}
          onNewSubBlock={() =>
            instance
              ? setAsking({ block: editing.block, placement: instance })
              : newSubBlock(editing.block, editing.placement)
          }
          habitType={habitTypeOf(lists.types)}
        />
      )}
      {copying && (
        <DuplicateDialog
          title={copying.title}
          onChoose={(withSubBlocks) => {
            onChange(copyState(copying, withSubBlocks))
            setCopying(null)
          }}
          onCancel={() => setCopying(null)}
        />
      )}
      {asking && (
        <Dialog open onOpenChange={(open) => !open && setAsking(null)}>
          <DialogContent
            title="New sub-block"
            description="Choose which days of the parent the sub-block is for"
            className="inset-x-4 inset-y-auto top-1/2 -translate-y-1/2 rounded-xl border md:max-w-sm"
          >
            <p className="mb-4 text-sm text-muted-foreground">
              “{asking.block.title}” repeats. Add the sub-block to:
            </p>
            <div className="flex flex-col gap-2">
              <Button onClick={() => newSubBlock(asking.block, asking.placement)}>
                Only this day
              </Button>
              <Button onClick={() => newSubBlock(asking.block, asking.placement, true)}>
                Every day of the series
              </Button>
              <Button variant="outline" onClick={() => setAsking(null)}>
                Cancel
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
      <RepeatSaveDialog question={repeat.question} />
      {saving && (
        <ScopeDialog
          open
          title={editing!.block.title}
          question="Save the changes to which?"
          choices={saving.choices}
          onChoose={(scope) => void saveTo(scope)}
          onCancel={() => setSaving(null)}
        />
      )}
    </>
  )
}

export function BlockDialog(props: Props) {
  const { state, lists, onChange } = props
  // Kept out here, so its question can still be asked once the form has closed
  const addToDay = useAddToDay()
  const editing = state?.mode === 'edit'
  // Starts the contents over for each block shown
  const key =
    state?.mode === 'edit'
      ? state.block.id
      : `new-${state?.parent?.id ?? ''}-${state?.copy?.source.id ?? ''}`

  return (
    <>
      <Dialog open={state !== null} onOpenChange={(open) => !open && onChange(null)}>
        {state && (
          <DialogContent
            title={editing ? 'Edit block' : 'New block'}
            description={editing ? 'Change this block or its status' : 'Add a new block'}
          >
            {lists ? (
              <Content key={key} {...props} state={state} lists={lists} addToDay={addToDay} />
            ) : (
              <p className="text-muted-foreground">Loading…</p>
            )}
          </DialogContent>
        )}
      </Dialog>
      <AlreadyThereDialog {...addToDay.dialog} />
    </>
  )
}

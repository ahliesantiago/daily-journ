import { CalendarClock, CalendarMinus, Check, SkipForward, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import type { BlockStatus } from '@/blocks/statusStyles'
import type { TemplateLists } from '@/blocks/useTemplateLists'
import { Button } from '@/components/ui/button'
import type { Block } from '@/data/blocks'
import { blockStatus } from './events'
import type { Placement } from './occurrences'
import type { Target } from './subBlocks'
import { useBlockActions } from './useBlockActions'

const statusButtons = {
  completed: { label: 'Complete', icon: Check },
  skipped: { label: 'Skip', icon: SkipForward },
  cancelled: { label: 'Cancel block', icon: X },
} as const

/** Complete, skip or postpone, cancel and delete. Pressing a status again takes it back */
export function StatusActions({
  block,
  placement,
  lists,
  unfinished,
  hasSubBlocks,
  defaultDuration,
  onDone,
}: {
  block: Block
  /** The instance opened. Blocks opened without one have no day */
  placement: Placement | undefined
  lists: TemplateLists
  /** What inside the block has no status yet */
  unfinished: Target[]
  hasSubBlocks: boolean
  defaultDuration: number
  onDone: () => void
}) {
  const actions = useBlockActions()
  const [confirming, setConfirming] = useState(false)
  const [askingComplete, setAskingComplete] = useState(false)
  const [error, setError] = useState('')

  const oneTime = block.recurrence_kind === 'none'
  const slot = placement?.slot ?? null
  const status = placement ? placement.status : oneTime ? blockStatus(block) : null
  // A repeating block has a status per day, so there must be a day
  const hasStatus = oneTime || slot !== null
  const isHabit = lists.types.some(
    (type) => type.id === block.type_id && type.is_default && type.name === 'Habits',
  )
  const offered: BlockStatus[] = !hasStatus
    ? []
    : slot !== null || isHabit
      ? ['completed', 'skipped', 'cancelled']
      : ['completed', 'cancelled']
  // Events are completed by the clock, not by hand
  const statuses = block.is_event ? offered.filter((value) => value !== 'completed') : offered
  // Only a block with a single date can have it taken away
  const canPostpone = oneTime && block.start_date !== null

  async function run(change: () => Promise<unknown>) {
    setError('')
    try {
      await change()
      onDone()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong')
    }
  }

  function press(value: BlockStatus, active: boolean) {
    // Completing a block with unfinished sub-blocks asks about them first
    if (value === 'completed' && !active && unfinished.length > 0) setAskingComplete(true)
    else void run(() => actions.setStatus(block, slot, active ? null : value))
  }

  const completeWithSubBlocks = () =>
    run(() => actions.completeAll([{ block, slot }, ...unfinished]))

  return (
    <div className="mb-5 border-b pb-4">
      <div role="group" aria-label="Actions" className="flex flex-wrap gap-2">
        {statuses.map((value) => {
          const { label, icon: Icon } = statusButtons[value]
          const active = status === value
          return (
            <Button
              key={value}
              size="sm"
              variant={active ? 'default' : 'outline'}
              aria-pressed={active}
              onClick={() => press(value, active)}
            >
              <Icon aria-hidden />
              {label}
            </Button>
          )
        })}
        {canPostpone && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => run(() => actions.postpone(block, defaultDuration))}
          >
            <CalendarClock aria-hidden />
            Postpone
          </Button>
        )}
        {slot?.added && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => run(() => actions.removeInstance(block, slot))}
          >
            <CalendarMinus aria-hidden />
            Remove from this day
          </Button>
        )}
        <Button size="sm" variant="outline" onClick={() => setConfirming(true)}>
          <Trash2 aria-hidden />
          Delete
        </Button>
      </div>
      {askingComplete && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">
            “{block.title}” has unfinished sub-blocks. Complete:
          </span>
          <Button size="sm" onClick={() => run(() => actions.setStatus(block, slot, 'completed'))}>
            Only this
          </Button>
          <Button variant="outline" size="sm" onClick={completeWithSubBlocks}>
            This and its sub-blocks
          </Button>
        </div>
      )}
      {confirming && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">
            Delete “{block.title}”{oneTime ? '' : ' and all its repeats'}? It can't be undone.
          </span>
          <Button variant="destructive" size="sm" onClick={() => run(() => actions.remove(block))}>
            {hasSubBlocks ? 'Delete only this' : 'Confirm delete'}
          </Button>
          {hasSubBlocks && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => run(() => actions.removeTree(block))}
            >
              Delete with sub-blocks
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => setConfirming(false)}>
            Keep it
          </Button>
          {hasSubBlocks && (
            <p className="w-full text-sm text-muted-foreground">
              Deleting only this keeps its sub-blocks as ordinary blocks.
            </p>
          )}
        </div>
      )}
      {block.is_event && (
        <p className="mt-3 text-sm text-muted-foreground">
          {status === 'completed'
            ? 'This event is over, so it counts as completed.'
            : 'An event counts as completed once it is over.'}
        </p>
      )}
      {!oneTime && (
        <p className="mt-3 text-sm text-muted-foreground">
          {slot ? 'Status buttons apply to this day only. ' : ''}Changes in the form below apply to
          every repeat.
        </p>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}

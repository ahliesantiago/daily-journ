import {
  Archive,
  ArchiveRestore,
  CalendarClock,
  CalendarMinus,
  Check,
  Copy,
  RotateCcw,
  SkipForward,
  Trash2,
  Unlink,
  X,
} from 'lucide-react'
import { useState } from 'react'
import type { BlockStatus } from '@/blocks/statusStyles'
import type { TemplateLists } from '@/blocks/useTemplateLists'
import { Button } from '@/components/ui/button'
import type { Block } from '@/data/blocks'
import { daysOwn } from './editDay'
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
  subBlocks,
  onDuplicate,
  defaultDuration,
  onDone,
}: {
  subBlocks: Block[]
  block: Block
  /** The instance opened. Blocks opened without one have no day */
  placement: Placement | undefined
  lists: TemplateLists
  /** What inside the block has no status yet */
  unfinished: Target[]
  hasSubBlocks: boolean
  /** Starts a copy of the block */
  onDuplicate: () => void
  defaultDuration: number
  onDone: () => void
}) {
  const actions = useBlockActions()
  const [confirming, setConfirming] = useState(false)
  // For a repeating block opened on a day: which days Delete is about, once chosen
  const [deleting, setDeleting] = useState<'one' | 'future' | 'all' | null>(null)
  const [detaching, setDetaching] = useState(false)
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
  // Types that complete by themselves are completed by the clock, not by hand
  const statuses = block.auto_completes ? offered.filter((value) => value !== 'completed') : offered
  // Only a block with a single date can have it taken away
  const canPostpone = oneTime && block.start_date !== null

  const askWhich = !oneTime && slot !== null && deleting === null
  const someDays = deleting === 'one' || deleting === 'future' ? deleting : null
  const own = someDays && slot ? daysOwn(subBlocks, block.id, slot.on, someDays === 'future') : []
  const asksAboutSubBlocks = someDays ? own.length > 0 : hasSubBlocks
  const remove = (withSubBlocks: boolean) =>
    run(() => {
      if (someDays) return actions.removeDays(placement!, someDays, withSubBlocks)
      return withSubBlocks ? actions.removeTree(block) : actions.remove(block)
    })

  function closeDelete() {
    setConfirming(false)
    setDeleting(null)
  }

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
        {slot && !oneTime && (
          <Button size="sm" variant="outline" onClick={() => setDetaching(true)}>
            <Unlink aria-hidden />
            Detach from series
          </Button>
        )}
        {slot && placement?.changed && (
          <Button size="sm" variant="outline" onClick={() => run(() => actions.reset(placement))}>
            <RotateCcw aria-hidden />
            Reset to series
          </Button>
        )}
        <Button size="sm" variant="outline" onClick={onDuplicate}>
          <Copy aria-hidden />
          Duplicate
        </Button>
        <Button
          size="sm"
          variant="outline"
          title={
            oneTime && !hasSubBlocks && !isHabit
              ? undefined
              : 'Archives the whole block, with its repeats and sub-blocks'
          }
          onClick={() => run(() => actions.archive(block, !block.archived_at))}
        >
          {block.archived_at ? <ArchiveRestore aria-hidden /> : <Archive aria-hidden />}
          {block.archived_at ? 'Restore' : 'Archive'}
        </Button>
        <Button size="sm" variant="outline" onClick={() => setConfirming(true)}>
          <Trash2 aria-hidden />
          Delete
        </Button>
      </div>
      {detaching && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">
            Make this day a block of its own? It can't rejoin the series.
          </span>
          <Button size="sm" onClick={() => run(() => actions.detach(placement!))}>
            Confirm detach
          </Button>
          <Button variant="outline" size="sm" onClick={() => setDetaching(false)}>
            Keep it
          </Button>
        </div>
      )}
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
      {confirming && askWhich && (
        <div
          role="group"
          aria-label="Delete which"
          className="mt-3 flex flex-wrap items-center gap-2"
        >
          <span className="text-sm text-muted-foreground">“{block.title}” repeats. Delete:</span>
          <Button variant="outline" size="sm" onClick={() => setDeleting('one')}>
            This one
          </Button>
          {!slot.hourly && !slot.added && (
            <Button variant="outline" size="sm" onClick={() => setDeleting('future')}>
              This and future
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => setDeleting('all')}>
            All
          </Button>
          <Button variant="ghost" size="sm" onClick={closeDelete}>
            Keep it
          </Button>
        </div>
      )}
      {confirming && !askWhich && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">
            {someDays === 'one' && `Delete this day of “${block.title}”?`}
            {someDays === 'future' && `Delete “${block.title}” from this day on?`}
            {!someDays && `Delete “${block.title}”${oneTime ? '' : ' and all its repeats'}?`} It
            can't be undone.
          </span>
          <Button variant="destructive" size="sm" onClick={() => remove(false)}>
            {asksAboutSubBlocks ? 'Delete only this' : 'Confirm delete'}
          </Button>
          {asksAboutSubBlocks && (
            <Button variant="outline" size="sm" onClick={() => remove(true)}>
              Delete with sub-blocks
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={closeDelete}>
            Keep it
          </Button>
          {asksAboutSubBlocks && (
            <p className="w-full text-sm text-muted-foreground">
              Deleting only this keeps its sub-blocks as ordinary blocks.
            </p>
          )}
        </div>
      )}
      {block.auto_completes && (
        <p className="mt-3 text-sm text-muted-foreground">
          {status === 'completed'
            ? 'This is over, so it counts as completed.'
            : 'It counts as completed once it is over, unless you cancel or postpone it.'}
        </p>
      )}
      {!oneTime && (
        <p className="mt-3 text-sm text-muted-foreground">
          {slot
            ? `Status buttons apply to this day only.${placement?.changed ? ' This day has its own changes.' : ''} Saving the form below asks which repeats to change.`
            : 'Saving the form below asks how far its changes reach.'}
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

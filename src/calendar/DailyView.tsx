import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useState } from 'react'
import { statusClass, type BlockStatus } from '@/blocks/statusStyles'
import type { TemplateLists } from '@/blocks/useTemplateLists'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { blocks, type Block } from '@/data/blocks'
import { defaultSettings, type Settings } from '@/data/settings'
import { useSettings } from '@/data/useSettings'
import { cn } from '@/lib/utils'
import { colorClass } from '@/templates/colors'
import { BlockDialog, type BlockDialogState } from './BlockDialog'
import { planChange, type Change, type Scope } from './changes'
import { addDays, longDay, toDay } from './dates'
import { DayGrid, type GridItem } from './DayGrid'
import { placementsOnDay, type Placement } from './occurrences'
import { ScopeDialog } from './ScopeDialog'
import { NoFixedSchedule, Unscheduled, type SideItem } from './SideSections'
import { useBlockActions } from './useBlockActions'
import { useNow } from './useNow'

/** A block as it will look once a drag is saved */
function preview(placement: Placement, change: Change): Placement {
  const start = Math.max(0, placement.startMinutes + (change.moved ?? 0))
  const end =
    change.length !== undefined
      ? placement.startMinutes + change.length
      : placement.endMinutes + (change.moved ?? 0)
  return {
    ...placement,
    startMinutes: start,
    endMinutes: Math.min(24 * 60, end),
    pane: change.pane ?? placement.pane,
  }
}

/** Without a priority, a block counts as the least important */
const unranked = 999

const displayKeys = {
  completed: 'completedDisplay',
  skipped: 'skippedDisplay',
  cancelled: 'cancelledDisplay',
} as const satisfies Record<BlockStatus, keyof Settings>

export function DailyView({
  day,
  onDayChange,
  lists,
}: {
  day: string
  onDayChange: (day: string) => void
  lists: TemplateLists | undefined
}) {
  const settings = useSettings().data ?? defaultSettings
  const now = useNow()
  const [dialog, setDialog] = useState<BlockDialogState | null>(null)
  const [showHidden, setShowHidden] = useState(false)
  /** A drag that is being saved, or waits to hear which repeats it is for */
  const [pending, setPending] = useState<{ placement: Placement; change: Change } | null>(null)
  const [asking, setAsking] = useState(false)
  const [saveError, setSaveError] = useState('')
  const actions = useBlockActions()

  const dayQuery = useQuery({
    queryKey: ['blocks', 'day', day],
    queryFn: () => blocks.listForDay(day),
  })
  // The same list as the Unscheduled filter on the Blocks page
  const unscheduledQuery = useQuery({
    queryKey: ['blocks', 'unscheduled'],
    queryFn: () => blocks.list('unscheduled'),
  })

  const ranks = new Map(lists?.priorities.map((priority) => [priority.id, priority.position]))
  const rankOf = (block: Block) => (block.priority_id && ranks.get(block.priority_id)) || unranked

  /** The classes for a block with a status: its colors, and how the settings say it looks */
  function look(block: Block, status: string | null) {
    const category = lists?.categories.find((item) => block.category_ids.includes(item.id))
    const colors = category ? colorClass(category.color) : 'bg-primary/15 text-foreground'
    const base = `${colors} border-black/10 dark:border-white/10`
    if (!status) return base

    const display = settings[displayKeys[status as BlockStatus]]
    // A hidden block that is shown anyway looks set aside
    const faded = statusClass(display === 'hide' ? 'gray_out' : display, status as BlockStatus)
    return `${base} ${faded}`
  }

  const isHidden = (status: string | null) =>
    Boolean(status && settings[displayKeys[status as BlockStatus]] === 'hide')
  const shown = (status: string | null) => showHidden || !isHidden(status)

  const placements = (dayQuery.data ?? []).flatMap((block) =>
    placementsOnDay(block, day, settings.defaultDurationMinutes),
  )
  const unscheduled = unscheduledQuery.data ?? []
  // A repeating block without a date has no day for a status to belong to
  const unscheduledStatus = (block: Block) =>
    block.recurrence_kind === 'none' ? block.status : null
  const hiddenCount =
    placements.filter(({ status }) => isHidden(status)).length +
    unscheduled.filter((block) => isHidden(unscheduledStatus(block))).length

  const gridItems: GridItem[] = placements
    .filter(({ kind, status }) => kind === 'timed' && shown(status))
    .map((placement) => ({
      placement:
        pending?.placement.key === placement.key ? preview(placement, pending.change) : placement,
      rank: rankOf(placement.block),
      className: look(placement.block, placement.status),
    }))
  const unfixed: SideItem[] = placements
    .filter(({ kind, status }) => kind === 'unfixed' && shown(status))
    .map((placement) => ({
      key: placement.key,
      block: placement.block,
      placement,
      className: look(placement.block, placement.status),
      done: placement.status === 'completed',
      completable: true,
    }))
  const unscheduledItems: SideItem[] = unscheduled
    .filter((block) => shown(unscheduledStatus(block)))
    .map((block) => ({
      key: block.id,
      block,
      className: look(block, unscheduledStatus(block)),
      done: unscheduledStatus(block) === 'completed',
      completable: block.recurrence_kind === 'none',
    }))

  async function attempt(change: () => Promise<unknown>) {
    setSaveError('')
    try {
      await change()
    } catch (caught) {
      setSaveError(caught instanceof Error ? caught.message : 'Something went wrong')
    }
  }

  async function save(placement: Placement, change: Change, scope: Scope) {
    setAsking(false)
    await attempt(() => actions.apply(planChange(placement, change, scope)))
    setPending(null)
  }

  function drag(placement: Placement, change: Change) {
    // The block shows where it was dropped until the change is saved or given up
    setPending({ placement, change })
    if (placement.slot) setAsking(true)
    else void save(placement, change, 'all')
  }

  const toggle = (block: Block, placement: Placement | undefined, done: boolean) =>
    void attempt(() => actions.setStatus(block, placement?.slot ?? null, done ? null : 'completed'))

  const sideActions = {
    onOpen: ({ block, placement }: SideItem) => setDialog({ mode: 'edit', block, placement }),
    onToggle: ({ block, placement, done }: SideItem) => toggle(block, placement, done),
  }

  const today = toDay(now)
  const nowMinutes = day === today ? now.getHours() * 60 + now.getMinutes() : undefined

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          size="icon"
          aria-label="Previous day"
          onClick={() => onDayChange(addDays(day, -1))}
        >
          <ChevronLeft aria-hidden />
        </Button>
        <Button
          variant="outline"
          size="icon"
          aria-label="Next day"
          onClick={() => onDayChange(addDays(day, 1))}
        >
          <ChevronRight aria-hidden />
        </Button>
        <Button variant="outline" disabled={day === today} onClick={() => onDayChange(today)}>
          Today
        </Button>
        <Input
          type="date"
          aria-label="Go to date"
          value={day}
          // Ignores a cleared field, since a day is always shown
          onChange={(event) => event.target.value && onDayChange(event.target.value)}
          className="w-auto min-w-0"
        />
        <Button
          className="ml-auto"
          disabled={!lists}
          onClick={() => setDialog({ mode: 'new', startAt: `${day}T09:00` })}
        >
          <Plus aria-hidden />
          New block
        </Button>
      </div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-medium">{longDay(day)}</h2>
        {hiddenCount > 0 && (
          <label className={cn('flex items-center gap-2 text-sm')}>
            <input
              type="checkbox"
              checked={showHidden}
              onChange={(event) => setShowHidden(event.target.checked)}
            />
            Show hidden blocks ({hiddenCount})
          </label>
        )}
      </div>
      {saveError && (
        <p role="alert" className="mb-3 text-sm text-destructive">
          {saveError}
        </p>
      )}
      <div className="calendar-layout">
        <NoFixedSchedule items={unfixed} {...sideActions} />
        <div style={{ gridArea: 'hours' }} className="min-w-0">
          {dayQuery.isPending && <p className="text-muted-foreground">Loading…</p>}
          {dayQuery.isError && <p role="alert">{dayQuery.error.message}</p>}
          {dayQuery.isSuccess && (
            <DayGrid
              // Starts at the right time of day again for each day
              key={day}
              day={day}
              items={gridItems}
              nowMinutes={nowMinutes}
              onAdd={(startAt) => lists && setDialog({ mode: 'new', startAt })}
              onOpen={(placement) => setDialog({ mode: 'edit', block: placement.block, placement })}
              onToggle={(placement) =>
                toggle(placement.block, placement, placement.status === 'completed')
              }
              onChange={drag}
            />
          )}
        </div>
        <Unscheduled items={unscheduledItems} {...sideActions} />
      </div>
      <BlockDialog
        state={dialog}
        lists={lists}
        defaultDuration={settings.defaultDurationMinutes}
        onClose={() => setDialog(null)}
      />
      <ScopeDialog
        open={asking}
        title={pending?.placement.block.title ?? ''}
        hourly={pending?.placement.slot?.hourly ?? false}
        onChoose={(scope) => pending && void save(pending.placement, pending.change, scope)}
        onCancel={() => {
          setAsking(false)
          setPending(null)
        }}
      />
    </>
  )
}

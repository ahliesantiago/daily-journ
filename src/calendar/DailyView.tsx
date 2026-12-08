import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import type { TemplateLists } from '@/blocks/useTemplateLists'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { blocks, type Block } from '@/data/blocks'
import { defaultSettings } from '@/data/settings'
import { useSettings } from '@/data/useSettings'
import { cn } from '@/lib/utils'
import { BlockDialog, type BlockDialogState } from './BlockDialog'
import { AllDayBand } from './AllDayBand'
import { inAllDayBand, packBars } from './allDay'
import { CompleteDialog } from './CompleteDialog'
import type { Scope } from './changes'
import { addDays, longDay, mediumDay, toDay } from './dates'
import { DayGrid } from './DayGrid'
import { isHidden } from './look'
import { placementsOnDay, type Placement } from './occurrences'
import { ScopeDialog } from './ScopeDialog'
import { NoFixedSchedule, Unscheduled, type SideItem } from './SideSections'
import { useCompletion } from './useCompletion'
import { useCounting } from './useCounting'
import { ApplyTemplate } from '@/schedules/ApplyTemplate'
import { useDayExtras } from './useDayExtras'
import { SelectionBar } from './SelectionBar'
import { useDragging } from './useDragging'
import { useSelecting } from './useSelecting'
import { useNow } from './useNow'
import { placedBlocks, useUnscheduled } from './useUnscheduled'
import { ViewHeading } from './ViewHeading'

/** What the Planning page adds to the day */
export interface Planning {
  /** Whether a block from the list waits to be placed */
  placing: boolean
  /** Puts the waiting block at a start (YYYY-MM-DDTHH:mm), or on the day without a time */
  onPlace: (startAt: string | null) => void
  /** Puts a block dropped from the list there */
  onDropBlock: (blockId: string, startAt: string | null) => void
}

export function DailyView({
  day,
  onDayChange,
  lists,
  planning,
  overview,
  switcher,
}: {
  /** On the Dashboard: today only, with a way to the Calendar instead of moving between days */
  overview?: boolean
  /** The buttons that change the view, shown with the controls */
  switcher?: ReactNode
  /** While planning, the list of blocks beside the day takes the place of Unscheduled */
  planning?: Planning
  day: string
  onDayChange?: (day: string) => void
  lists: TemplateLists | undefined
}) {
  const settings = useSettings().data ?? defaultSettings
  const now = useNow()
  const [dialog, setDialog] = useState<BlockDialogState | null>(null)
  const [showHidden, setShowHidden] = useState(false)
  const extras = useDayExtras(day, day, lists, settings)
  const completion = useCompletion(settings.defaultDurationMinutes)
  const counting = useCounting(lists)

  const dayQuery = useQuery({
    queryKey: ['blocks', 'day', day],
    queryFn: () => blocks.listForDay(day),
  })
  const placements = (dayQuery.data ?? []).flatMap((block) =>
    placementsOnDay(block, day, settings.defaultDurationMinutes),
  )
  const dragging = useDragging(() => placements, extras.family.subBlocks)
  const selecting = useSelecting(dragging, day)
  const unscheduled = useUnscheduled({
    day,
    lists,
    settings,
    showHidden,
    look: extras.look,
    parentName: extras.parentName,
    progress: (block) => extras.progress(block, day),
    placed: placedBlocks(placements),
  })

  const shown = (status: string | null) => showHidden || !isHidden(settings, status)
  const hiddenCount =
    placements.filter(({ status }) => isHidden(settings, status)).length +
    (planning ? 0 : unscheduled.hiddenCount)

  const gridItems = dragging
    .preview(new Map([[day, placements.filter(({ kind }) => kind === 'timed')]]))
    .get(day)!
    .filter(({ status }) => shown(status))
    .map((placement) => extras.gridItem(placement, day))
  // Blocks meant to take the whole day go in the band over the hours
  const bars = packBars([day], () =>
    placements.filter((placement) => inAllDayBand(placement) && shown(placement.status)),
  )
  const unfixed: SideItem[] = placements
    .filter((placement) => placement.kind === 'unfixed' && !inAllDayBand(placement))
    .filter(({ status }) => shown(status))
    .map((placement) => ({
      key: placement.key,
      block: placement.block,
      placement,
      className: extras.look(placement.block, placement.status),
      parentName: extras.parentName(placement.block),
      progress: extras.progress(placement.block, day),
      done: placement.status === 'completed',
      completable: !placement.block.auto_completes,
      count: placement.everyDay
        ? () => void counting.record(placement.block, day, { delta: 1 })
        : undefined,
    }))

  const toggle = (block: Block, placement: Placement | undefined, done: boolean) =>
    void completion.toggle(block, placement, day, done)

  const sideActions = {
    onOpen: ({ block, placement }: SideItem) => setDialog({ mode: 'edit', block, placement }),
    onToggle: ({ block, placement, done }: SideItem) => toggle(block, placement, done),
  }

  const bar = {
    count: selecting.count,
    canSave: dragging.waiting,
    repeats: selecting.repeats,
    canFuture: selecting.canFuture,
    error: selecting.error,
    onCancel: selecting.clear,
    onSave: selecting.save,
    onArchive: () => void selecting.archive(),
    onDelete: (scope: Scope) => void selecting.remove(scope),
  }

  const today = toDay(now)
  const nowMinutes = day === today ? now.getHours() * 60 + now.getMinutes() : undefined

  return (
    <>
      {selecting.active && <SelectionBar {...bar} />}
      <div
        className={cn(
          'mb-2 flex flex-wrap items-center gap-1.5 md:mb-3 md:gap-2',
          selecting.active && 'hidden',
        )}
      >
        {switcher}
        {!overview && (
          <div className="flex min-w-0 items-center gap-1.5 max-md:flex-1 md:gap-2">
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="Previous day"
              onClick={() => onDayChange?.(addDays(day, -1))}
            >
              <ChevronLeft aria-hidden />
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="Next day"
              onClick={() => onDayChange?.(addDays(day, 1))}
            >
              <ChevronRight aria-hidden />
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={day === today}
              onClick={() => onDayChange?.(today)}
            >
              Today
            </Button>
            <Input
              type="date"
              aria-label="Go to date"
              value={day}
              // Ignores a cleared field, since a day is always shown
              onChange={(event) => event.target.value && onDayChange?.(event.target.value)}
              className="h-8 w-auto min-w-0 flex-1 px-2 md:flex-none md:px-3"
            />
          </div>
        )}
        <ViewHeading full={longDay(day)} short={mediumDay(day)} />
        {overview && (
          <Link
            to={`/calendar?view=daily&date=${day}`}
            className="text-sm text-primary hover:underline"
          >
            Open calendar
          </Link>
        )}
        {hiddenCount > 0 && (
          <label className="flex items-center gap-2 text-sm max-md:order-last">
            <input
              type="checkbox"
              checked={showHidden}
              onChange={(event) => setShowHidden(event.target.checked)}
            />
            Show hidden blocks ({hiddenCount})
          </label>
        )}
        <div className="ml-auto flex shrink-0 gap-1.5 md:gap-2">
          <ApplyTemplate
            day={day}
            onDay={placements}
            lists={lists}
            defaultDuration={settings.defaultDurationMinutes}
          />
          <Button
            size="sm"
            className="max-md:size-8 max-md:px-0"
            disabled={!lists}
            onClick={() => setDialog({ mode: 'new', startAt: `${day}T09:00` })}
          >
            <Plus aria-hidden />
            <span className="max-md:sr-only">New block</span>
          </Button>
        </div>
      </div>
      {(dragging.error || completion.error || counting.error || unscheduled.error) && (
        <p role="alert" className="mb-3 text-sm text-destructive">
          {dragging.error || completion.error || counting.error || unscheduled.error}
        </p>
      )}
      <div
        className={cn(
          'md:min-h-0 md:flex-1',
          // Beside other panels, the sections go above and below the hours
          planning
            ? 'flex flex-col gap-4'
            : overview
              ? 'flex min-h-0 flex-1 flex-col gap-2'
              : 'calendar-layout',
        )}
      >
        <NoFixedSchedule
          items={unfixed}
          target={
            planning && {
              placing: planning.placing,
              onPlace: () => planning.onPlace(null),
              onDropBlock: (id) => planning.onDropBlock(id, null),
            }
          }
          {...sideActions}
        />
        <div
          style={{ gridArea: 'hours' }}
          className={cn('min-h-0 min-w-0', (planning || overview) && 'md:flex-1')}
        >
          {dayQuery.isPending && <p className="text-muted-foreground">Loading…</p>}
          {dayQuery.isError && <p role="alert">{dayQuery.error.message}</p>}
          {dayQuery.isSuccess && (
            <DayGrid
              // Starts at the right time of day again for each day
              key={day}
              columns={[{ day, items: gridItems, nowMinutes }]}
              fill={!planning && !overview}
              allDay={
                bars.length > 0 ? (
                  <AllDayBand
                    count={1}
                    bars={bars}
                    look={(placement) => extras.look(placement.block, placement.status)}
                    onOpen={({ placement }) =>
                      setDialog({ mode: 'edit', block: placement.block, placement })
                    }
                    onToggle={({ placement }) =>
                      toggle(placement.block, placement, placement.status === 'completed')
                    }
                  />
                ) : undefined
              }
              onAdd={(startAt) => {
                if (planning?.placing) planning.onPlace(startAt)
                else if (lists) setDialog({ mode: 'new', startAt })
              }}
              placing={planning?.placing}
              onDropBlock={planning?.onDropBlock}
              onOpen={(placement) => setDialog({ mode: 'edit', block: placement.block, placement })}
              onToggle={(placement) =>
                toggle(placement.block, placement, placement.status === 'completed')
              }
              onChange={(placement, change, from, held) =>
                held
                  ? dragging.hold(placement, change, from)
                  : dragging.drag(placement, change, from)
              }
              selection={selecting}
              carriedBy={dragging.carriedBy}
              related={extras.related}
              isCollapsed={extras.isCollapsed}
              onCollapse={extras.onCollapse}
            />
          )}
        </div>
        {!planning && <Unscheduled items={unscheduled.items} {...sideActions} />}
      </div>
      <BlockDialog
        state={dialog}
        lists={lists}
        defaultDuration={settings.defaultDurationMinutes}
        day={day}
        onChange={setDialog}
      />
      <CompleteDialog {...completion.dialog} />
      <ScopeDialog {...dragging.dialog} />
    </>
  )
}

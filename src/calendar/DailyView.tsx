import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import type { TemplateLists } from '@/blocks/useTemplateLists'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { blocks, type Block } from '@/data/blocks'
import { defaultSettings } from '@/data/settings'
import { useSettings } from '@/data/useSettings'
import { cn } from '@/lib/utils'
import { BlockDialog, type BlockDialogState } from './BlockDialog'
import { openBlock } from './openBlock'
import { AllDayBand } from './AllDayBand'
import { inAllDayBand, packBars } from './allDay'
import { AmountDialog } from '@/habits/AmountDialog'
import { CompleteDialog } from './CompleteDialog'
import type { Scope } from './changes'
import { addDays, longDay, mediumDay, toDay } from './dates'
import { DayGrid } from './DayGrid'
import { CalendarFilters } from './CalendarFilters'
import { inShownCategory, isHidden, noChoices, statusShown, type StatusChoices } from './look'
import { placementsOnDay, type Placement } from './occurrences'
import { ScopeDialog } from './ScopeDialog'
import { NoFixedSchedule, type SideItem } from './SideSections'
import { UnscheduledSection } from './UnscheduledSection'
import { BacklogList } from './BacklogList'
import { useBacklog } from './useBacklog'
import { useCompletion } from './useCompletion'
import { useCounting } from './useCounting'
import { ApplyTemplate } from '@/schedules/ApplyTemplate'
import { useDayExtras } from './useDayExtras'
import { SelectionBar } from './SelectionBar'
import { useDragging } from './useDragging'
import { useSelecting } from './useSelecting'
import { useNow } from './useNow'
import { ViewHeading } from './ViewHeading'

export function DailyView({
  day,
  onDayChange,
  lists,
  overview,
  switcher,
  opening,
  onOpened,
}: {
  /** The id of a block to open on the day, such as from a tapped reminder */
  opening?: string | null
  onOpened?: () => void
  /** On the Dashboard: today only, with a way to the Calendar instead of moving between days */
  overview?: boolean
  /** The buttons that change the view, shown with the controls */
  switcher?: ReactNode
  day: string
  onDayChange?: (day: string) => void
  lists: TemplateLists | undefined
}) {
  const settings = useSettings().data ?? defaultSettings
  const now = useNow()
  const [dialog, setDialog] = useState<BlockDialogState | null>(null)
  // A block opened from the Backlog is on a day of its own
  const [dialogDay, setDialogDay] = useState<string | null>(null)
  const [choices, setChoices] = useState<StatusChoices>(noChoices)
  useEffect(() => {
    if (!opening) return
    onOpened?.()
    openBlock(opening, day, settings.defaultDurationMinutes)
      .then(setDialog)
      // A block deleted since its reminder simply doesn't open
      .catch(() => {})
  }, [opening, onOpened, day, settings.defaultDurationMinutes])
  const extras = useDayExtras(day, day, lists, settings)
  const completion = useCompletion(settings.defaultDurationMinutes)
  const counting = useCounting(lists)
  const backlog = useBacklog(toDay(now), settings.defaultDurationMinutes)

  const dayQuery = useQuery({
    queryKey: ['blocks', 'day', day],
    queryFn: () => blocks.listForDay(day),
  })
  const placements = (dayQuery.data ?? []).flatMap((block) =>
    placementsOnDay(block, day, settings.defaultDurationMinutes),
  )
  const dragging = useDragging(() => placements, extras.family.subBlocks)
  const selecting = useSelecting(dragging, day)

  const shown = ({ block, status }: Placement) =>
    inShownCategory(settings, block) && statusShown(settings, status, choices)
  // The Dashboard has no tabs, so it offers what its settings hide in one go
  const hiddenCount = placements.filter(
    ({ block, status }) => inShownCategory(settings, block) && isHidden(settings, status),
  ).length
  const backlogItems = backlog.items.filter((item) => inShownCategory(settings, item.block))

  const gridItems = dragging
    .preview(new Map([[day, placements.filter(({ kind }) => kind === 'timed')]]))
    .get(day)!
    .filter(shown)
    .map((placement) => extras.gridItem(placement, day))
  // Blocks meant to take the whole day go in the band over the hours
  const bars = packBars([day], () =>
    placements.filter((placement) => inAllDayBand(placement) && shown(placement)),
  )
  const unfixed: SideItem[] = placements
    .filter((placement) => placement.kind === 'unfixed' && !inAllDayBand(placement))
    .filter(shown)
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
        {overview && hiddenCount > 0 && (
          <label className="flex items-center gap-2 text-sm max-md:order-last">
            <input
              type="checkbox"
              checked={choices.completed === true}
              onChange={(event) =>
                setChoices(event.target.checked ? { completed: true, setAside: true } : noChoices)
              }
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
      {(dragging.error || completion.error || counting.error || backlog.error) && (
        <p role="alert" className="mb-3 text-sm text-destructive">
          {dragging.error || completion.error || counting.error || backlog.error}
        </p>
      )}
      <div className="md:flex md:min-h-0 md:flex-1 md:flex-col">
        <div
          className={cn(
            'md:min-h-0 md:flex-1',
            overview ? 'flex min-h-0 flex-1 flex-col gap-2' : 'calendar-layout',
          )}
        >
          <div
            style={{ gridArea: 'hours' }}
            className={cn('min-h-0 min-w-0', overview && 'md:flex-1')}
          >
            {dayQuery.isPending && <p className="text-muted-foreground">Loading…</p>}
            {dayQuery.isError && <p role="alert">{dayQuery.error.message}</p>}
            {dayQuery.isSuccess && (
              <DayGrid
                // Starts at the right time of day again for each day
                key={day}
                columns={[{ day, items: gridItems, nowMinutes }]}
                fill={!overview}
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
                onAdd={(startAt) => lists && setDialog({ mode: 'new', startAt, linkable: true })}
                onOpen={(placement) =>
                  setDialog({ mode: 'edit', block: placement.block, placement })
                }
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
          {overview ? (
            <NoFixedSchedule items={unfixed} {...sideActions} />
          ) : (
            <UnscheduledSection
              unfixed={unfixed}
              backlogCount={backlogItems.length}
              backlog={
                <BacklogList
                  items={backlogItems}
                  look={(item) => extras.look(item.block, null)}
                  onOpen={(item) => {
                    setDialogDay(item.day)
                    setDialog({ mode: 'edit', block: item.block, placement: item.placement })
                  }}
                  onComplete={(item) =>
                    void completion.toggle(item.block, item.placement, item.day, false)
                  }
                  onMoveToToday={(item) => void backlog.moveToToday(item)}
                  onMark={(item, status) => void backlog.mark(item, status)}
                />
              }
              {...sideActions}
            />
          )}
          {!overview && (
            <CalendarFilters
              lists={lists}
              choices={choices}
              onChoices={setChoices}
              edge
              style={{ gridArea: 'filters' }}
            />
          )}
        </div>
      </div>
      <BlockDialog
        state={dialog}
        lists={lists}
        defaultDuration={settings.defaultDurationMinutes}
        day={dialogDay ?? day}
        onChange={(state) => {
          setDialog(state)
          if (!state) setDialogDay(null)
        }}
      />
      <CompleteDialog {...completion.dialog} />
      <AmountDialog {...completion.amount} />
      <ScopeDialog {...dragging.dialog} />
    </>
  )
}

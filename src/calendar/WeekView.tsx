import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import type { TemplateLists } from '@/blocks/useTemplateLists'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { defaultSettings } from '@/data/settings'
import { useSettings } from '@/data/useSettings'
import { cn } from '@/lib/utils'
import { BlockDialog, type BlockDialogState } from './BlockDialog'
import { CompleteButton } from './CompleteButton'
import { AmountDialog } from '@/habits/AmountDialog'
import { CompleteDialog } from './CompleteDialog'
import {
  addDays,
  daysFrom,
  longDay,
  monthDay,
  parseDay,
  shortWeekday,
  startOfWeek,
  toDay,
} from './dates'
import { DayGrid } from './DayGrid'
import type { Placement } from './occurrences'
import { ScopeDialog } from './ScopeDialog'
import { Unscheduled, type SideItem } from './SideSections'
import { useCompletion } from './useCompletion'
import { useDayExtras } from './useDayExtras'
import { SelectionBar } from './SelectionBar'
import { useDragging } from './useDragging'
import { useSelecting } from './useSelecting'
import { useNow } from './useNow'
import { useRange } from './useRange'
import { placedBlocks, useUnscheduled } from './useUnscheduled'
import { AllDayBand } from './AllDayBand'
import { inAllDayBand, packBars } from './allDay'
import { isHidden } from './look'
import { ViewHeading } from './ViewHeading'
import { BlockIcon } from '@/blocks/BlockIcon'

const shortDate = (day: string) =>
  parseDay(day).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })

export function WeekView({
  day,
  onDayChange,
  onOpenDay,
  lists,
  switcher,
}: {
  /** The buttons that change the view, shown with the controls */
  switcher?: ReactNode
  day: string
  onDayChange: (day: string) => void
  /** Shows a day in the Daily view */
  onOpenDay: (day: string) => void
  lists: TemplateLists | undefined
}) {
  const settings = useSettings().data ?? defaultSettings
  const days = daysFrom(startOfWeek(day, settings.weekStartsOn), 7)
  const first = days[0]!
  const last = days[6]!
  const now = useNow()
  const today = toDay(now)
  const [dialog, setDialog] = useState<{ state: BlockDialogState; day: string } | null>(null)
  const [showHidden, setShowHidden] = useState(false)
  const range = useRange(days, lists, showHidden)
  const extras = useDayExtras(first, last, lists, settings)
  const completion = useCompletion(settings.defaultDurationMinutes)
  const dragging = useDragging((date) => range.byDay.get(date) ?? [], extras.family.subBlocks)
  const selecting = useSelecting(dragging, first)
  const unscheduled = useUnscheduled({
    day,
    lists,
    settings,
    showHidden,
    look: extras.look,
    parentName: extras.parentName,
    progress: (block) => extras.progress(block, day),
    placed: placedBlocks(range.byDay.get(day) ?? []),
  })
  const hiddenCount = range.hiddenCount + unscheduled.hiddenCount

  const open = (date: string, placement: Placement) =>
    setDialog({ day: date, state: { mode: 'edit', block: placement.block, placement } })
  const toggle = (date: string, placement: Placement) =>
    void completion.toggle(placement.block, placement, date, placement.status === 'completed')

  const shownByDay = dragging.preview(range.byDay)
  const columns = days.map((date) => ({
    day: date,
    items: (shownByDay.get(date) ?? [])
      .filter((item) => item.kind === 'timed')
      .map((item) => extras.gridItem(item, date)),
    nowMinutes: date === today ? now.getHours() * 60 + now.getMinutes() : undefined,
  }))

  /** A day's name, and its blocks without times */
  function header(date: string) {
    const unfixed = (range.byDay.get(date) ?? []).filter(
      (item) => item.kind === 'unfixed' && !inAllDayBand(item),
    )
    return (
      <div className="p-1">
        <button
          type="button"
          aria-label={`Open ${longDay(date)}`}
          aria-current={date === today ? 'date' : undefined}
          onClick={() => onOpenDay(date)}
          className={cn(
            'flex w-full items-center justify-center gap-1 rounded-md py-0.5 text-xs font-medium focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
            date === today ? 'bg-primary text-primary-foreground' : 'hover:bg-accent',
          )}
        >
          {shortWeekday(date)} <span className="text-sm">{Number(date.slice(8))}</span>
        </button>
        <ul
          aria-label={`No Fixed Schedule on ${longDay(date)}`}
          className="mt-1 flex max-h-20 min-h-2 flex-col gap-0.5 overflow-y-auto"
        >
          {unfixed.map((item) => (
            <li
              key={item.key}
              className={cn(
                'flex items-center rounded border',
                extras.look(item.block, item.status),
              )}
            >
              <button
                type="button"
                onClick={() => open(date, item)}
                className="min-w-0 flex-1 truncate rounded px-1.5 py-0.5 text-left text-xs focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none focus-visible:ring-inset"
              >
                <BlockIcon name={item.block.icon} />
                {item.block.title}
              </button>
              {!item.block.auto_completes && (
                <CompleteButton
                  title={item.block.title}
                  done={item.status === 'completed'}
                  onToggle={() => toggle(date, item)}
                  className="mr-0.5 size-4 [&_svg]:size-3"
                />
              )}
            </li>
          ))}
        </ul>
      </div>
    )
  }

  // Blocks meant to take the whole day, as bars across the days they last
  const bars = packBars(days, (date) =>
    (range.byDay.get(date) ?? []).filter(
      (item) => inAllDayBand(item) && (showHidden || !isHidden(settings, item.status)),
    ),
  )

  const sideActions = {
    onOpen: ({ block }: SideItem) => setDialog({ day, state: { mode: 'edit', block } }),
    onToggle: ({ block, done }: SideItem) => void completion.toggle(block, undefined, day, done),
  }

  return (
    <>
      {selecting.active && (
        <SelectionBar
          count={selecting.count}
          canSave={dragging.waiting}
          repeats={selecting.repeats}
          canFuture={selecting.canFuture}
          error={selecting.error}
          onCancel={selecting.clear}
          onSave={selecting.save}
          onArchive={() => void selecting.archive()}
          onDelete={(scope) => void selecting.remove(scope)}
        />
      )}
      <div
        className={cn(
          'mb-2 flex flex-wrap items-center gap-1.5 md:mb-3 md:gap-2',
          selecting.active && 'hidden',
        )}
      >
        {switcher}
        <div className="flex min-w-0 items-center gap-1.5 max-md:flex-1 md:gap-2">
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Previous week"
            onClick={() => onDayChange(addDays(day, -7))}
          >
            <ChevronLeft aria-hidden />
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Next week"
            onClick={() => onDayChange(addDays(day, 7))}
          >
            <ChevronRight aria-hidden />
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={day === today}
            onClick={() => onDayChange(today)}
          >
            Today
          </Button>
          <Input
            type="date"
            aria-label="Go to date"
            value={day}
            onChange={(event) => event.target.value && onDayChange(event.target.value)}
            className="h-8 w-auto min-w-0 flex-1 px-2 md:flex-none md:px-3"
          />
        </div>
        <ViewHeading
          full={`${shortDate(first)} – ${shortDate(last)}`}
          short={`${monthDay(first)} – ${monthDay(last)}`}
        />
        {(hiddenCount > 0 || showHidden) && (
          <label className="flex items-center gap-2 text-sm max-md:order-last">
            <input
              type="checkbox"
              checked={showHidden}
              onChange={(event) => setShowHidden(event.target.checked)}
            />
            Show hidden blocks ({hiddenCount})
          </label>
        )}
        <Button
          size="sm"
          className="ml-auto shrink-0 max-md:size-8 max-md:px-0"
          disabled={!lists}
          onClick={() => setDialog({ day, state: { mode: 'new', startAt: `${day}T09:00` } })}
        >
          <Plus aria-hidden />
          <span className="max-md:sr-only">New block</span>
        </Button>
      </div>
      {(dragging.error || completion.error || unscheduled.error) && (
        <p role="alert" className="mb-3 text-sm text-destructive">
          {dragging.error || completion.error || unscheduled.error}
        </p>
      )}
      {/* As on the Daily view, the hours take the height that is left and scroll inside it */}
      <div className="md:flex md:min-h-0 md:flex-1 md:flex-col">
        <div className="calendar-layout md:min-h-0 md:flex-1">
          <div style={{ gridArea: 'hours' }} className="min-h-0 min-w-0">
            {range.query.isPending && <p className="text-muted-foreground">Loading…</p>}
            {range.query.isError && <p role="alert">{range.query.error.message}</p>}
            {range.query.isSuccess && (
              <DayGrid
                key={first}
                fill
                columns={columns}
                header={header}
                allDay={
                  bars.length > 0 ? (
                    <AllDayBand
                      count={days.length}
                      bars={bars}
                      look={(placement) => extras.look(placement.block, placement.status)}
                      onOpen={(bar) => open(days[bar.first]!, bar.placement)}
                      onToggle={(bar) => toggle(days[bar.first]!, bar.placement)}
                    />
                  ) : undefined
                }
                focusColumn={Math.max(0, Math.min(days.indexOf(day), 4))}
                onAdd={(startAt) =>
                  lists &&
                  setDialog({
                    day: startAt.slice(0, 10),
                    state: { mode: 'new', startAt, linkable: true },
                  })
                }
                onOpen={(placement, date) => open(date, placement)}
                onToggle={(placement, date) => toggle(date, placement)}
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
          <Unscheduled items={unscheduled.items} {...sideActions} />
        </div>
      </div>
      <BlockDialog
        state={dialog?.state ?? null}
        lists={lists}
        defaultDuration={settings.defaultDurationMinutes}
        day={dialog?.day ?? day}
        onChange={(state) => setDialog(state && { state, day: dialog?.day ?? day })}
      />
      <CompleteDialog {...completion.dialog} />
      <AmountDialog {...completion.amount} />
      <ScopeDialog {...dragging.dialog} />
    </>
  )
}

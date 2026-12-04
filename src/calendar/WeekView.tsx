import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useState } from 'react'
import type { TemplateLists } from '@/blocks/useTemplateLists'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { defaultSettings } from '@/data/settings'
import { useSettings } from '@/data/useSettings'
import { cn } from '@/lib/utils'
import { BlockDialog, type BlockDialogState } from './BlockDialog'
import { CompleteButton } from './CompleteButton'
import { CompleteDialog } from './CompleteDialog'
import { addDays, daysFrom, longDay, parseDay, shortWeekday, startOfWeek, toDay } from './dates'
import { DayGrid } from './DayGrid'
import type { Placement } from './occurrences'
import { ScopeDialog } from './ScopeDialog'
import { Unscheduled, type SideItem } from './SideSections'
import { useCompletion } from './useCompletion'
import { useDayExtras } from './useDayExtras'
import { useDragging } from './useDragging'
import { useNow } from './useNow'
import { useRange } from './useRange'
import { useUnscheduled } from './useUnscheduled'

const shortDate = (day: string) =>
  parseDay(day).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })

export function WeekView({
  day,
  onDayChange,
  onOpenDay,
  lists,
}: {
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
  const unscheduled = useUnscheduled({
    settings,
    showHidden,
    look: extras.look,
    parentName: extras.parentName,
    progress: (block) => extras.progress(block, day),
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
    const unfixed = (range.byDay.get(date) ?? []).filter((item) => item.kind === 'unfixed')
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
                {item.block.title}
              </button>
              <CompleteButton
                title={item.block.title}
                done={item.status === 'completed'}
                onToggle={() => toggle(date, item)}
                className="mr-0.5 size-4 [&_svg]:size-3"
              />
            </li>
          ))}
        </ul>
      </div>
    )
  }

  const sideActions = {
    onOpen: ({ block }: SideItem) => setDialog({ day, state: { mode: 'edit', block } }),
    onToggle: ({ block, done }: SideItem) => void completion.toggle(block, undefined, day, done),
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          size="icon"
          aria-label="Previous week"
          onClick={() => onDayChange(addDays(day, -7))}
        >
          <ChevronLeft aria-hidden />
        </Button>
        <Button
          variant="outline"
          size="icon"
          aria-label="Next week"
          onClick={() => onDayChange(addDays(day, 7))}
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
          onChange={(event) => event.target.value && onDayChange(event.target.value)}
          className="w-auto min-w-0"
        />
        <Button
          className="ml-auto"
          disabled={!lists}
          onClick={() => setDialog({ day, state: { mode: 'new', startAt: `${day}T09:00` } })}
        >
          <Plus aria-hidden />
          New block
        </Button>
      </div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-medium">
          {shortDate(first)} – {shortDate(last)}
        </h2>
        {(hiddenCount > 0 || showHidden) && (
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={showHidden}
              onChange={(event) => setShowHidden(event.target.checked)}
            />
            Show hidden blocks ({hiddenCount})
          </label>
        )}
      </div>
      {(dragging.error || completion.error) && (
        <p role="alert" className="mb-3 text-sm text-destructive">
          {dragging.error || completion.error}
        </p>
      )}
      {range.query.isPending && <p className="text-muted-foreground">Loading…</p>}
      {range.query.isError && <p role="alert">{range.query.error.message}</p>}
      {range.query.isSuccess && (
        <DayGrid
          key={first}
          columns={columns}
          header={header}
          focusColumn={Math.max(0, Math.min(days.indexOf(day), 4))}
          onAdd={(startAt) =>
            lists && setDialog({ day: startAt.slice(0, 10), state: { mode: 'new', startAt } })
          }
          onOpen={(placement, date) => open(date, placement)}
          onToggle={(placement, date) => toggle(date, placement)}
          onChange={dragging.drag}
          carriedBy={dragging.carriedBy}
          related={extras.related}
          isCollapsed={extras.isCollapsed}
          onCollapse={extras.onCollapse}
        />
      )}
      <div className="mt-4 grid max-w-md">
        <Unscheduled items={unscheduled.items} {...sideActions} />
      </div>
      <BlockDialog
        state={dialog?.state ?? null}
        lists={lists}
        defaultDuration={settings.defaultDurationMinutes}
        day={dialog?.day ?? day}
        onChange={(state) => setDialog(state && { state, day: dialog?.day ?? day })}
      />
      <CompleteDialog {...completion.dialog} />
      <ScopeDialog {...dragging.dialog} />
    </>
  )
}

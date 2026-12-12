import { Plus } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import type { TemplateLists } from '@/blocks/useTemplateLists'
import { Button } from '@/components/ui/button'
import { defaultSettings } from '@/data/settings'
import { useSettings } from '@/data/useSettings'
import { cn } from '@/lib/utils'
import { BlockDialog, type BlockDialogState } from './BlockDialog'
import { AmountDialog } from '@/habits/AmountDialog'
import { CompleteDialog } from './CompleteDialog'
import {
  addMonths,
  formatMinutes,
  longDay,
  monthGrid,
  monthTitle,
  shortWeekday,
  toDay,
} from './dates'
import { DayList } from './DayList'
import type { Placement } from './occurrences'
import { useCompletion } from './useCompletion'
import { useMediaQuery, wideScreen } from './useMediaQuery'
import { useRange } from './useRange'
import { ViewControls } from './ViewControls'
import { CalendarFilters } from './CalendarFilters'
import { ViewHeading } from './ViewHeading'
import { BlockIcon } from '@/blocks/BlockIcon'

/** How many blocks a day shows before "+n more" */
const shownPerDay = 3

export function MonthlyView({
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
  const wide = useMediaQuery(wideScreen)
  const [showHidden, setShowHidden] = useState(false)
  const [dialog, setDialog] = useState<{ state: BlockDialogState; day: string } | null>(null)
  const weekStartsOn = (useSettings().data ?? defaultSettings).weekStartsOn
  const days = monthGrid(day, weekStartsOn)
  const range = useRange(days, lists, showHidden)
  const completion = useCompletion(range.settings.defaultDurationMinutes)
  const today = toDay(new Date())
  const month = day.slice(0, 7)

  const open = (date: string, placement: Placement) =>
    setDialog({ day: date, state: { mode: 'edit', block: placement.block, placement } })
  /** A block added from the month has a date, and no time yet */
  const add = (date: string) => {
    if (lists) setDialog({ day: date, state: { mode: 'new', startAt: date, linkable: true } })
  }

  const selected = range.byDay.get(day) ?? []

  return (
    <>
      <div className="mb-2 flex flex-wrap items-center gap-1.5 md:mb-3 md:gap-2">
        {switcher}
        <ViewControls
          unit="month"
          onPrevious={() => onDayChange(addMonths(day, -1))}
          onNext={() => onDayChange(addMonths(day, 1))}
          onToday={() => onDayChange(today)}
          atToday={day === today}
        />
        <ViewHeading full={monthTitle(day)} short={monthTitle(day)} />
        <Button
          size="sm"
          className="ml-auto max-md:size-8 max-md:px-0"
          disabled={!lists}
          onClick={() => add(day)}
        >
          <Plus aria-hidden />
          <span className="max-md:sr-only">New block</span>
        </Button>
      </div>
      {range.query.isError && <p role="alert">{range.query.error.message}</p>}
      {completion.error && <p role="alert">{completion.error}</p>}
      <div className="overflow-hidden rounded-xl border bg-card">
        <div aria-hidden className="grid grid-cols-7 border-b text-center text-xs font-medium">
          {days.slice(0, 7).map((date) => (
            <span key={date} className="py-2 text-muted-foreground">
              {shortWeekday(date)}
            </span>
          ))}
        </div>
        <ul aria-label={monthTitle(day)} className="grid grid-cols-7">
          {days.map((date, index) => {
            const items = range.byDay.get(date) ?? []
            const number = Number(date.slice(8))
            return (
              <li
                key={date}
                data-date={date}
                onClick={() => (wide ? add(date) : onDayChange(date))}
                className={cn(
                  'group min-w-0 cursor-pointer border-border p-1 md:min-h-28',
                  index % 7 !== 6 && 'border-r',
                  index < days.length - 7 && 'border-b',
                  date.slice(0, 7) !== month && 'bg-muted/50 text-muted-foreground',
                  !wide && date === day && 'bg-accent',
                )}
              >
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    aria-label={`${wide ? 'Open' : 'Select'} ${longDay(date)}`}
                    aria-current={date === today ? 'date' : undefined}
                    onClick={(event) => {
                      event.stopPropagation()
                      if (wide) onOpenDay(date)
                      else onDayChange(date)
                    }}
                    className={cn(
                      'mx-auto flex size-7 items-center justify-center rounded-full text-sm focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none md:mx-0',
                      date === today
                        ? 'bg-primary font-semibold text-primary-foreground'
                        : 'hover:bg-accent',
                    )}
                  >
                    {number}
                  </button>
                  {wide && (
                    <button
                      type="button"
                      aria-label={`Add block on ${longDay(date)}`}
                      onClick={(event) => {
                        event.stopPropagation()
                        add(date)
                      }}
                      className="flex size-6 items-center justify-center rounded-md opacity-0 group-hover:opacity-100 hover:bg-accent focus-visible:opacity-100 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                    >
                      <Plus aria-hidden className="size-4" />
                    </button>
                  )}
                </div>
                {wide ? (
                  <div className="mt-1 flex flex-col gap-0.5">
                    {items.slice(0, shownPerDay).map((item) => {
                      const parent = range.parentName(item.block)
                      return (
                        <button
                          key={item.key}
                          type="button"
                          title={parent ? `${item.block.title}, in ${parent}` : item.block.title}
                          onClick={(event) => {
                            event.stopPropagation()
                            open(date, item)
                          }}
                          className={cn(
                            'truncate rounded border px-1.5 py-0.5 text-left text-xs focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
                            range.look(item),
                          )}
                        >
                          {item.kind === 'timed' && (
                            <span className="mr-1 opacity-70">
                              {formatMinutes(item.startMinutes)}
                            </span>
                          )}
                          <BlockIcon name={item.block.icon} />
                          {item.block.title}
                          {parent && <span className="ml-1 opacity-70">in {parent}</span>}
                        </button>
                      )
                    })}
                    {items.length > shownPerDay && (
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation()
                          onOpenDay(date)
                        }}
                        className="rounded px-1.5 text-left text-xs text-muted-foreground hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                      >
                        +{items.length - shownPerDay} more
                      </button>
                    )}
                  </div>
                ) : (
                  <div aria-hidden className="mt-1 flex h-2 justify-center gap-0.5">
                    {items.slice(0, shownPerDay).map((item) => (
                      <span
                        key={item.key}
                        data-testid="dot"
                        className="size-1.5 rounded-full bg-primary"
                      />
                    ))}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      </div>
      <div className="mt-2">
        <CalendarFilters
          lists={lists}
          hiddenCount={range.hiddenCount}
          showHidden={showHidden}
          onShowHidden={setShowHidden}
        />
      </div>
      {!wide && (
        <section aria-label="Selected day" className="mt-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-medium">{longDay(day)}</h3>
            <Button variant="outline" size="sm" onClick={() => onOpenDay(day)}>
              Open day
            </Button>
          </div>
          {selected.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing on this day.</p>
          ) : (
            <DayList
              label={`Blocks on ${longDay(day)}`}
              items={selected}
              lists={lists}
              look={range.look}
              parentName={range.parentName}
              onOpen={(item) => open(day, item)}
              onToggle={(item) =>
                void completion.toggle(item.block, item, day, item.status === 'completed')
              }
            />
          )}
        </section>
      )}
      <BlockDialog
        state={dialog?.state ?? null}
        lists={lists}
        defaultDuration={range.settings.defaultDurationMinutes}
        day={dialog?.day ?? day}
        onChange={(state) => setDialog(state && { state, day: dialog?.day ?? day })}
      />
      <CompleteDialog {...completion.dialog} />
      <AmountDialog {...completion.amount} />
    </>
  )
}

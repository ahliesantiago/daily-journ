import { ChevronLeft, ChevronRight } from 'lucide-react'
import { addMonths, monthGrid, monthTitle, shortWeekday } from '@/calendar/dates'
import { Button } from '@/components/ui/button'
import type { Metric } from '@/data/templates'
import { cn } from '@/lib/utils'
import { swatches } from '@/templates/colors'
import { DayCell } from './DayCell'
import { offeredOf } from './options'
import { spreadOf, summarize } from './shading'
import { useEntriesBetween } from './useEntriesBetween'

/** A month of one metric's days, shaded by value, with arrows back to earlier months */
export function MonthCalendar({
  metric,
  month,
  today,
  weekStartsOn,
  onMonth,
  onPick,
}: {
  metric: Metric
  /** YYYY-MM */
  month: string
  today: string
  weekStartsOn: 'monday' | 'sunday'
  onMonth: (month: string) => void
  onPick: (day: string) => void
}) {
  const grid = monthGrid(`${month}-01`, weekStartsOn)
  const query = useEntriesBetween(grid[0]!, grid.at(-1)!)
  const entries = (query.data ?? []).filter((entry) => entry.metric_id === metric.id)
  const inMonth = entries.filter((entry) => entry.logged_on.startsWith(month))
  const spread = spreadOf(inMonth)
  const title = monthTitle(`${month}-01`)
  const move = (count: number) => onMonth(addMonths(`${month}-01`, count).slice(0, 7))

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-1">
        <h3 className="font-medium">{title}</h3>
        <div className="ml-auto flex">
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Previous month"
            onClick={() => move(-1)}
          >
            <ChevronLeft aria-hidden />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Next month"
            disabled={month >= today.slice(0, 7)}
            onClick={() => move(1)}
          >
            <ChevronRight aria-hidden />
          </Button>
        </div>
      </div>
      <p className="text-sm text-muted-foreground">
        {query.data ? summarize(metric, inMonth) : 'Loading…'}
      </p>
      {metric.kind === 'choice' && (
        <ul
          aria-label={`${metric.name} options`}
          className="flex flex-wrap gap-x-3 gap-y-1 text-sm"
        >
          {offeredOf(metric).map((option) => {
            const days = inMonth.filter((entry) => Number(entry.value) === option.id).length
            return (
              <li key={option.id} className="flex items-center gap-1">
                <span aria-hidden className={cn('size-2.5 rounded-full', swatches[option.color])} />
                {option.label}
                <span className="text-muted-foreground tabular-nums">{days}</span>
              </li>
            )
          })}
        </ul>
      )}
      {query.error && (
        <p role="alert" className="text-sm text-destructive">
          {query.error.message}
        </p>
      )}
      <div role="group" aria-label={title} className="grid grid-cols-7 gap-x-1 gap-y-1">
        {grid.slice(0, 7).map((day) => (
          <span
            key={`head-${day}`}
            aria-hidden
            className="text-center text-xs text-muted-foreground"
          >
            {shortWeekday(day)}
          </span>
        ))}
        {grid.map((day) =>
          day.startsWith(month) ? (
            <div key={day} className="flex justify-center">
              <DayCell
                metric={metric}
                day={day}
                entry={entries.find((entry) => entry.logged_on === day)}
                spread={spread}
                today={today}
                onOpen={onPick}
              />
            </div>
          ) : (
            <span key={day} aria-hidden />
          ),
        )}
      </div>
    </div>
  )
}

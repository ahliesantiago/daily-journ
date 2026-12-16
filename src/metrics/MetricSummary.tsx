import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { addMonths, monthGrid, monthTitle, shortWeekday } from '@/calendar/dates'
import { Button } from '@/components/ui/button'
import type { MetricEntry } from '@/data/metrics'
import type { Metric } from '@/data/templates'
import { cn } from '@/lib/utils'
import { swatches, tintClass } from '@/templates/colors'
import { iconChoice } from '@/templates/icons'
import { DayCell } from './DayCell'
import { offeredOf } from './options'
import { spreadOf, summarize } from './shading'
import { useEntriesBetween } from './useEntriesBetween'

/** One metric: its last week to fill in quickly, and a month of colored days to page through */
export function MetricSummary({
  metric,
  week,
  weekEntries,
  today,
  weekStartsOn,
  onOpen,
}: {
  metric: Metric
  /** The last seven days, ending today */
  week: string[]
  weekEntries: MetricEntry[]
  today: string
  weekStartsOn: 'monday' | 'sunday'
  onOpen: (metric: Metric, day: string) => void
}) {
  const [month, setMonth] = useState(today.slice(0, 7))
  const grid = monthGrid(`${month}-01`, weekStartsOn)
  const query = useEntriesBetween(grid[0]!, grid.at(-1)!)
  const mine = (entries: MetricEntry[]) => entries.filter((entry) => entry.metric_id === metric.id)
  const monthEntries = mine(query.data ?? [])
  const recent = mine(weekEntries)
  // Numbers are shaded against everything in view, so the week and the month agree
  const spread = spreadOf([...monthEntries, ...recent])
  const inMonth = monthEntries.filter((entry) => entry.logged_on.startsWith(month))
  const entryOn = (entries: MetricEntry[], day: string) =>
    entries.find((entry) => entry.logged_on === day)
  const look = iconChoice(metric.icon)
  const cell = (day: string, entries: MetricEntry[]) => (
    <DayCell
      metric={metric}
      day={day}
      entry={entryOn(entries, day)}
      spread={spread}
      today={today}
      onOpen={(chosen) => onOpen(metric, chosen)}
    />
  )

  return (
    <li
      aria-label={metric.name}
      className={cn(
        'flex flex-col gap-3 rounded-xl border px-3 py-3',
        tintClass(metric.color) ?? 'bg-card',
      )}
    >
      <div className="flex items-center gap-2">
        {look && <look.icon aria-hidden className="size-4 text-muted-foreground" />}
        <h2 className="font-medium">{metric.name}</h2>
      </div>

      <div role="group" aria-label="Last 7 days" className="grid grid-cols-7 gap-1">
        {week.map((day) => (
          <div key={day} className="flex flex-col items-center gap-0.5">
            <span aria-hidden className="text-[0.7rem] text-muted-foreground">
              {shortWeekday(day)}
            </span>
            {cell(day, recent)}
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-1.5 border-t pt-2">
        <div className="flex items-center gap-1">
          <h3 className="text-sm font-medium">{monthTitle(`${month}-01`)}</h3>
          <div className="ml-auto flex">
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Previous month"
              onClick={() => setMonth(addMonths(`${month}-01`, -1).slice(0, 7))}
            >
              <ChevronLeft aria-hidden />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Next month"
              disabled={month >= today.slice(0, 7)}
              onClick={() => setMonth(addMonths(`${month}-01`, 1).slice(0, 7))}
            >
              <ChevronRight aria-hidden />
            </Button>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          {query.data ? summarize(metric, inMonth) : 'Loading…'}
        </p>
        {metric.kind === 'choice' && (
          <ul
            aria-label={`${metric.name} options`}
            className="flex flex-wrap gap-x-3 gap-y-1 text-xs"
          >
            {offeredOf(metric).map((option) => {
              const days = inMonth.filter((entry) => Number(entry.value) === option.id).length
              return (
                <li key={option.id} className="flex items-center gap-1">
                  <span
                    aria-hidden
                    className={cn('size-2.5 rounded-full', swatches[option.color])}
                  />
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
        <div
          role="group"
          aria-label={monthTitle(`${month}-01`)}
          className="grid grid-cols-7 gap-x-1 gap-y-0.5"
        >
          {grid.slice(0, 7).map((day) => (
            <span
              key={`head-${day}`}
              aria-hidden
              className="text-center text-[0.7rem] text-muted-foreground"
            >
              {shortWeekday(day)}
            </span>
          ))}
          {grid.map((day) =>
            day.startsWith(month) ? (
              <div key={day} className="flex justify-center">
                {cell(day, monthEntries)}
              </div>
            ) : (
              <span key={day} aria-hidden />
            ),
          )}
        </div>
      </div>
    </li>
  )
}

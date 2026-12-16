import { ChevronRight } from 'lucide-react'
import { shortWeekday } from '@/calendar/dates'
import type { MetricEntry } from '@/data/metrics'
import type { Metric } from '@/data/templates'
import { cn } from '@/lib/utils'
import { tintClass } from '@/templates/colors'
import { iconChoice } from '@/templates/icons'
import { DayCell } from './DayCell'
import { spreadOf, summarize } from './shading'

/**
 * One metric's last seven days, each tapped to fill it in. Tapping anywhere else on the card
 * opens its month calendar
 */
export function WeekCard({
  metric,
  week,
  entries,
  today,
  onLog,
  onOpenMonth,
}: {
  metric: Metric
  /** The last seven days, ending today */
  week: string[]
  entries: MetricEntry[]
  today: string
  onLog: (metric: Metric, day: string) => void
  onOpenMonth: (metric: Metric) => void
}) {
  const recent = entries.filter(
    (entry) => entry.metric_id === metric.id && week.includes(entry.logged_on),
  )
  const spread = spreadOf(recent)
  const look = iconChoice(metric.icon)

  return (
    <li
      aria-label={metric.name}
      onClick={() => onOpenMonth(metric)}
      className={cn(
        'flex cursor-pointer flex-col gap-2 rounded-xl border px-3 py-2.5 transition-shadow hover:shadow-sm',
        tintClass(metric.color) ?? 'bg-card',
      )}
    >
      {/* The way in for the keyboard and screen readers; a tap on the card does the same */}
      <button
        type="button"
        aria-label={`${metric.name}: open the month`}
        onClick={(event) => {
          event.stopPropagation()
          onOpenMonth(metric)
        }}
        className="-mx-1 flex items-center gap-2 rounded-md px-1 text-left focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        {look && <look.icon aria-hidden className="size-4 text-muted-foreground" />}
        <h2 className="font-medium">{metric.name}</h2>
        <ChevronRight aria-hidden className="ml-auto size-4 text-muted-foreground" />
      </button>
      <div
        role="group"
        aria-label="Last 7 days"
        className="grid grid-cols-7 gap-1"
        // Tapping a day logs it, rather than opening the month
        onClick={(event) => event.stopPropagation()}
      >
        {week.map((day) => (
          <div key={day} className="flex flex-col items-center gap-0.5">
            <span aria-hidden className="text-[0.7rem] text-muted-foreground">
              {shortWeekday(day)}
            </span>
            <DayCell
              metric={metric}
              day={day}
              entry={recent.find((entry) => entry.logged_on === day)}
              spread={spread}
              today={today}
              onOpen={(chosen) => onLog(metric, chosen)}
            />
          </div>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">{summarize(metric, recent, week.length)}</p>
    </li>
  )
}

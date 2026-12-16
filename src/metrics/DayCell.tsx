import { monthDay, parseDay } from '@/calendar/dates'
import type { MetricEntry } from '@/data/metrics'
import type { Metric } from '@/data/templates'
import { cn } from '@/lib/utils'
import { swatches, type ColorName } from '@/templates/colors'
import { optionFor } from './options'
import { describe, strength, type Spread } from './shading'

/**
 * A day's color: a choice's option, or gray once that option is removed; otherwise the metric's
 * own color. None for no color or one this version doesn't know
 */
function colorOf(metric: Metric, value: number | null) {
  if (metric.kind === 'choice' && value !== null) {
    const option = optionFor(metric, value)
    return option && !option.removed ? swatches[option.color] : swatches.gray
  }
  return metric.color && metric.color in swatches ? swatches[metric.color as ColorName] : undefined
}

/** One day of a metric: a dot shaded by its value, which opens that day's value to change */
export function DayCell({
  metric,
  day,
  entry,
  spread,
  today,
  onOpen,
}: {
  metric: Metric
  day: string
  entry: MetricEntry | undefined
  spread: Spread
  today: string
  onOpen: (day: string) => void
}) {
  const value = entry ? Number(entry.value) : null
  const shade = value === null ? null : strength(metric, value, spread)
  const future = day > today
  const fill = colorOf(metric, value)
  // A strongly shaded day keeps its number readable: dark on the palette, light on the theme's
  const strong = shade !== null && shade >= 0.6
  const strongText = fill ? 'text-gray-950' : 'text-primary-foreground'

  return (
    <button
      type="button"
      disabled={future}
      aria-label={`${monthDay(day)}: ${value === null ? 'not logged' : describe(metric, value)}`}
      title={entry?.note || undefined}
      onClick={() => onOpen(day)}
      className={cn(
        'relative flex aspect-square w-full max-w-10 items-center justify-center justify-self-center rounded-full text-xs tabular-nums',
        'focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
        future ? 'text-muted-foreground/50' : 'hover:bg-accent',
        day === today && 'font-semibold underline underline-offset-2',
      )}
    >
      {shade !== null && shade > 0 && (
        <span
          aria-hidden
          className={cn('absolute inset-0.5 rounded-full', fill ?? 'bg-primary')}
          style={{ opacity: shade }}
        />
      )}
      {/* A "No" is logged, so it shows as an outline rather than nothing */}
      {shade === 0 && (
        <span
          aria-hidden
          className="absolute inset-0.5 rounded-full border-2 border-dashed border-muted-foreground/40"
        />
      )}
      <span className={cn('relative', strong && strongText)}>{parseDay(day).getDate()}</span>
    </button>
  )
}

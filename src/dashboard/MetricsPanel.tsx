import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, LayoutGrid, Square } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { metricEntries } from '@/data/metrics'
import type { MetricsView } from '@/data/settings'
import { metrics, type Metric } from '@/data/templates'
import { MetricCard } from '@/journal/MetricCard'
import { cn } from '@/lib/utils'
import { colorClass } from '@/templates/colors'
import { iconChoice } from '@/templates/icons'

function Icon({ metric }: { metric: Metric }) {
  const look = iconChoice(metric.icon)
  // Without an icon, the first letters stand in
  if (!look) return <span className="text-sm font-semibold">{metric.name.slice(0, 2)}</span>
  return <look.icon aria-hidden className="size-5" />
}

/**
 * Today's metrics: one at a time to scroll through, or a grid of icons to pick from.
 * Switching here lasts until the Dashboard is left. Settings decide how it starts
 */
export function MetricsPanel({ day, startAs }: { day: string; startAs: MetricsView }) {
  const [chosenView, setView] = useState<MetricsView | null>(null)
  const view = chosenView ?? startAs
  const [index, setIndex] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const list = useQuery({ queryKey: ['metrics'], queryFn: metrics.list })
  const entries = useQuery({
    queryKey: ['metric_entries', day],
    queryFn: () => metricEntries.listForDay(day),
  })
  const all = list.data ?? []
  const entryOf = (metric: Metric) => entries.data?.find((item) => item.metric_id === metric.id)

  function card(metric: Metric) {
    const entry = entryOf(metric)
    return (
      <ul aria-label="Metrics">
        <MetricCard
          key={`${metric.id}-${day}-${entry?.updated_at ?? ''}`}
          metric={metric}
          day={day}
          entry={entry}
        />
      </ul>
    )
  }

  const current = all[Math.min(index, all.length - 1)]
  const selected = all.find((metric) => metric.id === picked)
  const move = (by: number) =>
    setIndex((Math.min(index, all.length - 1) + by + all.length) % all.length)
  const problem = list.error ?? entries.error

  return (
    <section aria-label="Today’s metrics" className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-medium">Metrics</h2>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setView(view === 'grid' ? 'carousel' : 'grid')}
        >
          {view === 'grid' ? <Square aria-hidden /> : <LayoutGrid aria-hidden />}
          {view === 'grid' ? 'One at a time' : 'Show as grid'}
        </Button>
      </div>
      {problem && <p role="alert">{problem.message}</p>}
      {!problem && (!list.data || !entries.data) && (
        <p className="text-muted-foreground">Loading…</p>
      )}
      {list.data && entries.data && view === 'carousel' && current && (
        <>
          {card(current)}
          <div className="flex items-center justify-between gap-2">
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="Previous metric"
              onClick={() => move(-1)}
            >
              <ChevronLeft aria-hidden />
            </Button>
            <span className="text-sm text-muted-foreground">
              {Math.min(index, all.length - 1) + 1} of {all.length} · {entries.data.length} filled
              in
            </span>
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="Next metric"
              onClick={() => move(1)}
            >
              <ChevronRight aria-hidden />
            </Button>
          </div>
        </>
      )}
      {list.data && entries.data && view === 'grid' && (
        <>
          <div role="group" aria-label="Choose a metric" className="flex flex-wrap gap-2">
            {all.map((metric) => {
              const filled = Boolean(entryOf(metric))
              return (
                <button
                  key={metric.id}
                  type="button"
                  title={metric.name}
                  aria-label={`${metric.name}${filled ? ', filled in' : ''}`}
                  aria-pressed={picked === metric.id}
                  onClick={() => setPicked(picked === metric.id ? null : metric.id)}
                  className={cn(
                    'relative flex size-11 items-center justify-center rounded-lg border focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
                    metric.color ? colorClass(metric.color) : 'bg-card',
                    filled && 'border-primary',
                    filled && !metric.color && 'bg-primary/15 text-primary',
                    picked === metric.id && 'ring-2 ring-primary',
                  )}
                >
                  <Icon metric={metric} />
                  {filled && metric.color && (
                    <span
                      aria-hidden
                      className="absolute -top-1 -right-1 size-2.5 rounded-full border border-card bg-primary"
                    />
                  )}
                </button>
              )
            })}
          </div>
          {selected && card(selected)}
        </>
      )}
    </section>
  )
}

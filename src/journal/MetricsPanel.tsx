import { useQuery } from '@tanstack/react-query'
import { metricEntries } from '@/data/metrics'
import { metrics } from '@/data/templates'
import { MetricCard } from './MetricCard'

/** Every metric for a day, ready to be filled in */
export function MetricsPanel({ day }: { day: string }) {
  const list = useQuery({ queryKey: ['metrics'], queryFn: metrics.list })
  const entries = useQuery({
    queryKey: ['metric_entries', day],
    queryFn: () => metricEntries.listForDay(day),
  })
  const problem = list.error ?? entries.error

  if (problem) return <p role="alert">{problem.message}</p>
  if (!list.data || !entries.data) return <p className="text-muted-foreground">Loading…</p>
  return (
    <ul
      aria-label="Metrics"
      className="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] items-start gap-2"
    >
      {list.data.map((metric) => {
        const entry = entries.data.find((item) => item.metric_id === metric.id)
        return (
          <MetricCard
            // Starts over for another day, or when the entry changes elsewhere
            key={`${metric.id}-${day}-${entry?.updated_at ?? ''}`}
            metric={metric}
            day={day}
            entry={entry}
          />
        )
      })}
    </ul>
  )
}

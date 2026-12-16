import { useQuery } from '@tanstack/react-query'
import { metricEntries } from '@/data/metrics'
import type { Metric } from '@/data/templates'
import { MetricCard } from '@/journal/MetricCard'

/** One metric's value for one day, to fill in, change or clear */
export function DayLog({ metric, day }: { metric: Metric; day: string }) {
  // Shared with the Journal's day, so either one shows a change made in the other
  const entries = useQuery({
    queryKey: ['metric_entries', day],
    queryFn: () => metricEntries.listForDay(day),
  })

  if (entries.error) return <p role="alert">{entries.error.message}</p>
  if (!entries.data) return <p className="text-muted-foreground">Loading…</p>
  const entry = entries.data.find((item) => item.metric_id === metric.id)
  return (
    <ul>
      <MetricCard
        // Starts over when the entry changes elsewhere
        key={`${metric.id}-${day}-${entry?.updated_at ?? ''}`}
        metric={metric}
        day={day}
        entry={entry}
      />
    </ul>
  )
}

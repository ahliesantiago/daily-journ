import { useQuery } from '@tanstack/react-query'
import { longDay } from '@/calendar/dates'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { metricEntries } from '@/data/metrics'
import type { Metric } from '@/data/templates'
import { MetricCard } from '@/journal/MetricCard'

/** A small window to fill in, change or clear one metric's value for one day */
export function LogDialog({
  chosen,
  onClose,
}: {
  chosen: { metric: Metric; day: string } | null
  onClose: () => void
}) {
  const day = chosen?.day ?? ''
  // Shared with the Journal's day, so either one shows a change made in the other
  const entries = useQuery({
    queryKey: ['metric_entries', day],
    queryFn: () => metricEntries.listForDay(day),
    enabled: chosen !== null,
  })

  return (
    <Dialog open={chosen !== null} onOpenChange={(open) => !open && onClose()}>
      {chosen && (
        <DialogContent
          title={longDay(chosen.day)}
          description={`Log ${chosen.metric.name} for this day`}
          // A small window on phones too, rather than the whole screen
          className="max-md:inset-x-3 max-md:top-1/2 max-md:bottom-auto max-md:-translate-y-1/2 max-md:rounded-xl max-md:border max-md:pt-4"
        >
          {entries.error && <p role="alert">{entries.error.message}</p>}
          {!entries.data && !entries.error && <p className="text-muted-foreground">Loading…</p>}
          {entries.data && (
            <ul>
              {(() => {
                const entry = entries.data.find((item) => item.metric_id === chosen.metric.id)
                return (
                  <MetricCard
                    key={`${chosen.metric.id}-${day}-${entry?.updated_at ?? ''}`}
                    metric={chosen.metric}
                    day={day}
                    entry={entry}
                  />
                )
              })()}
            </ul>
          )}
        </DialogContent>
      )}
    </Dialog>
  )
}

import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { addDays, longDay, toDay } from '@/calendar/dates'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { metricEntries } from '@/data/metrics'
import { metrics } from '@/data/templates'
import { Page } from '@/pages/Page'
import { journal } from '@/pages/pages'
import { MetricCard } from './MetricCard'

const isDay = (value: string | null): value is string =>
  Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)))

export function JournalPage() {
  const [params, setParams] = useSearchParams()
  const today = toDay(new Date())
  const asked = params.get('date')
  const day = isDay(asked) ? asked : today
  const show = (next: string) => setParams({ date: next }, { replace: true })
  const list = useQuery({ queryKey: ['metrics'], queryFn: metrics.list })
  const entries = useQuery({
    queryKey: ['metric_entries', day],
    queryFn: () => metricEntries.listForDay(day),
  })
  const problem = list.error ?? entries.error

  return (
    <Page page={journal}>
      <div className="flex max-w-3xl flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Previous day"
            onClick={() => show(addDays(day, -1))}
          >
            <ChevronLeft aria-hidden />
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Next day"
            onClick={() => show(addDays(day, 1))}
          >
            <ChevronRight aria-hidden />
          </Button>
          <Button variant="outline" size="sm" disabled={day === today} onClick={() => show(today)}>
            Today
          </Button>
          <Input
            type="date"
            aria-label="Journal date"
            value={day}
            onChange={(event) => event.target.value && show(event.target.value)}
            className="h-8 w-auto min-w-0"
          />
        </div>
        <h2 className="font-medium">{longDay(day)}</h2>
        {problem && <p role="alert">{problem.message}</p>}
        {!problem && (list.isPending || entries.isPending) && (
          <p className="text-muted-foreground">Loading…</p>
        )}
        {list.isSuccess && entries.isSuccess && (
          <ul aria-label="Metrics" className="grid items-start gap-2 sm:grid-cols-2">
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
        )}
      </div>
    </Page>
  )
}

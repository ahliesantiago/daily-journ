import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { addDays, daysFrom, toDay } from '@/calendar/dates'
import { defaultSettings } from '@/data/settings'
import { metrics as metricList, type Metric } from '@/data/templates'
import { useSettings } from '@/data/useSettings'
import { Page } from '@/pages/Page'
import { metrics } from '@/pages/pages'
import { LogDialog } from './LogDialog'
import { MetricSummary } from './MetricSummary'
import { useEntriesBetween } from './useEntriesBetween'

/** Every metric at a glance: the last week to fill in, and a month of days shaded by value */
export function MetricsPage() {
  const today = toDay(new Date())
  const week = daysFrom(addDays(today, -6), 7)
  const list = useQuery({ queryKey: ['metrics'], queryFn: metricList.list })
  const recent = useEntriesBetween(week[0]!, today)
  const weekStartsOn = (useSettings().data ?? defaultSettings).weekStartsOn
  const [chosen, setChosen] = useState<{ metric: Metric; day: string } | null>(null)
  const problem = list.error ?? recent.error

  return (
    <Page page={metrics}>
      <div className="max-w-5xl">
        {problem && <p role="alert">{problem.message}</p>}
        {!problem && (!list.data || !recent.data) && (
          <p className="text-muted-foreground">Loading…</p>
        )}
        {list.data && list.data.length === 0 && (
          <p className="text-muted-foreground">
            No metrics yet. Add some in{' '}
            <Link to="/templates/metrics" className="underline underline-offset-2">
              Templates
            </Link>
            .
          </p>
        )}
        {list.data && recent.data && list.data.length > 0 && (
          <ul
            aria-label="Metrics"
            className="grid grid-cols-[repeat(auto-fill,minmax(17rem,1fr))] items-start gap-3"
          >
            {list.data.map((metric) => (
              <MetricSummary
                key={metric.id}
                metric={metric}
                week={week}
                weekEntries={recent.data}
                today={today}
                weekStartsOn={weekStartsOn}
                onOpen={(picked, day) => setChosen({ metric: picked, day })}
              />
            ))}
          </ul>
        )}
      </div>
      <LogDialog chosen={chosen} onClose={() => setChosen(null)} />
    </Page>
  )
}

import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { isDay, toDay } from '@/calendar/dates'
import { Button } from '@/components/ui/button'
import { Page } from '@/pages/Page'
import { statistics } from '@/pages/pages'
import { BlocksTab } from './BlocksTab'
import { visible, type Filters } from './filters'
import { MetricsTab } from './MetricsTab'
import { NotesTab } from './NotesTab'
import { OverviewTab } from './OverviewTab'
import { presets, type Preset } from './range'
import { RangeBar } from './RangeBar'
import { useStats } from './useStats'

const tabs = [
  { value: 'overview', label: 'Overview' },
  { value: 'blocks', label: 'Blocks' },
  { value: 'metrics', label: 'Metrics' },
  { value: 'notes', label: 'Notes' },
] as const

type Tab = (typeof tabs)[number]['value']

const selectClass =
  'h-8 rounded-md border border-input bg-card px-2 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm'

export function StatisticsPage() {
  const [params, setParams] = useSearchParams()
  const today = toDay(new Date())
  const preset: Preset =
    presets.find((item) => item.value === params.get('range'))?.value ?? 'month'
  const anchor = isDay(params.get('date')) ? params.get('date')! : today
  const tab: Tab = tabs.find((item) => item.value === params.get('tab'))?.value ?? 'overview'
  const [filters, setFilters] = useState<Filters>({ category: '', type: '' })
  const stats = useStats(preset, anchor)
  const show = (changes: { range?: Preset; date?: string; tab?: Tab }) =>
    setParams(
      { range: changes.range ?? preset, date: changes.date ?? anchor, tab: changes.tab ?? tab },
      { replace: true },
    )
  const scoped = visible(stats.all, filters)
  const { lists } = stats

  return (
    <Page page={statistics}>
      <div className="flex max-w-5xl flex-col gap-3">
        <div role="group" aria-label="Show" className="flex gap-1.5 overflow-x-auto">
          {tabs.map(({ value, label }) => (
            <Button
              key={value}
              size="sm"
              variant={tab === value ? 'default' : 'outline'}
              aria-pressed={tab === value}
              onClick={() => show({ tab: value })}
            >
              {label}
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1.5 md:gap-2">
          <RangeBar
            preset={preset}
            anchor={anchor}
            range={stats.range}
            today={today}
            onChange={show}
          />
          {lists && tab !== 'metrics' && tab !== 'notes' && (
            <div className="ml-auto flex flex-wrap gap-1.5">
              <label className="sr-only" htmlFor="stats-category">
                Category
              </label>
              <select
                id="stats-category"
                value={filters.category}
                onChange={(event) => setFilters({ ...filters, category: event.target.value })}
                className={selectClass}
              >
                <option value="">All categories</option>
                {lists.categories.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
              <label className="sr-only" htmlFor="stats-type">
                Type
              </label>
              <select
                id="stats-type"
                value={filters.type}
                onChange={(event) => setFilters({ ...filters, type: event.target.value })}
                className={selectClass}
              >
                <option value="">All types</option>
                {lists.types.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
        {stats.error && <p role="alert">{stats.error.message}</p>}
        {!stats.error && stats.loading && <p className="text-muted-foreground">Loading…</p>}
        {!stats.loading && (
          <div className="mt-1">
            {tab === 'overview' && <OverviewTab stats={stats} scoped={scoped} preset={preset} />}
            {tab === 'blocks' && <BlocksTab stats={stats} scoped={scoped} />}
            {tab === 'metrics' && <MetricsTab stats={stats} />}
            {tab === 'notes' && <NotesTab stats={stats} />}
          </div>
        )}
      </div>
    </Page>
  )
}

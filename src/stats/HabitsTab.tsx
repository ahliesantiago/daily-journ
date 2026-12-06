import { useState } from 'react'
import { describeRecurrence } from '@/blocks/recurrence'
import { bucketsFor, ratesPerBucket } from './buckets'
import { ColumnChart } from './charts/ColumnChart'
import { Figure } from './charts/Figure'
import { Heatmap, type Cell } from './charts/Heatmap'
import { RankedBars, type Row } from './charts/RankedBars'
import { StatTile } from './charts/StatTile'
import {
  averageRating,
  hasStreak,
  perDay,
  streaks,
  summarize,
  type BlockStats,
  type Outcome,
} from './engine'
import { percent, times } from './format'
import type { Preset } from './range'
import type { Stats } from './useStats'

const fills: Record<Outcome, string | null> = {
  done: 'var(--viz-series)',
  missed: 'var(--viz-axis)',
  skipped: 'var(--viz-none)',
  cancelled: null,
  pending: null,
}

const words: Record<Outcome, string> = {
  done: 'Done',
  missed: 'Missed',
  skipped: 'Skipped',
  cancelled: 'Cancelled',
  pending: 'Still to do',
}

/** The legend of the day squares of one habit */
function Key() {
  return (
    <ul className="viz mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {(['done', 'missed', 'skipped'] as const).map((outcome) => (
        <li key={outcome} className="flex items-center gap-1.5">
          <span
            aria-hidden
            className="size-3 rounded-[3px] border"
            style={{ background: fills[outcome] ?? undefined, borderColor: 'var(--viz-axis)' }}
          />
          {words[outcome]}
        </li>
      ))}
    </ul>
  )
}

function Detail({ stats, item, preset }: { stats: Stats; item: BlockStats; preset: Preset }) {
  const { range, end } = stats
  const summary = summarize(item.occasions, range.first, range.last)
  const run = streaks(item.occasions.filter((occasion) => occasion.day <= end))
  const rating = averageRating(item.block, range.first, range.last)
  const loose = item.shape === 'loose'
  const doneInRange = item.doneDays.filter((day) => day >= range.first && day <= range.last)

  const cells: Cell[] = loose
    ? doneInRange.map((day) => ({ day, fill: 'var(--viz-series)', value: 'Done' }))
    : item.occasions
        .filter((o) => o.day >= range.first && o.day <= range.last)
        .map((o) => ({
          day: o.day,
          fill: fills[o.outcome],
          value: words[o.outcome],
          detail: item.shape === 'periodic' ? 'The last day of the week or month' : undefined,
        }))

  const days = perDay([item], range.first, range.last)
  const buckets = bucketsFor(preset, range)
  const rates = ratesPerBucket(buckets, days)

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <StatTile
          label={loose ? 'Done' : 'Completion rate'}
          value={
            loose ? String(doneInRange.length) : summary.rate === null ? '–' : percent(summary.rate)
          }
          detail={
            loose
              ? 'In this range'
              : `${summary.done} of ${summary.done + summary.missed + summary.skipped}`
          }
        />
        {hasStreak(item) && (
          <>
            <StatTile
              label="Current streak"
              value={String(run.current)}
              detail={item.shape === 'periodic' ? 'In a row' : 'Days in a row'}
            />
            <StatTile label="Best streak" value={String(run.best)} />
          </>
        )}
        {rating && (
          <StatTile
            label="Average rating"
            value={percent(rating.share)}
            detail={`Of its scale, ${times(rating.count)} rated`}
          />
        )}
      </div>
      <Figure
        title={`${item.block.title}, day by day`}
        refreshing={stats.refreshing}
        chart={
          <>
            <Heatmap
              first={range.first}
              last={end < range.last ? end : range.last}
              cells={cells}
              weekStartsOn={stats.weekStartsOn}
              label={`${item.block.title}, day by day`}
            />
            <Key />
          </>
        }
        columns={['Day', 'Outcome']}
        rows={cells.map((cell) => [cell.day, cell.value])}
      />
      {!loose && (
        <Figure
          title="Rate over time"
          refreshing={stats.refreshing}
          chart={
            <ColumnChart
              label={`${item.block.title}, rate over time`}
              columns={rates.map(({ bucket, done, due, rate }) => ({
                key: bucket.key,
                label: bucket.label,
                title: bucket.title,
                value: rate,
                detail: `${done} of ${due} done`,
              }))}
            />
          }
          columns={['Period', 'Done', 'Due']}
          rows={rates.map(({ bucket, done, due }) => [bucket.title, String(done), String(due)])}
        />
      )}
    </div>
  )
}

export function HabitsTab({
  stats,
  scoped,
  preset,
}: {
  stats: Stats
  scoped: BlockStats[]
  preset: Preset
}) {
  const { range, end, lists } = stats
  const habits = scoped.filter(({ block }) => block.habit_direction !== null)
  const [chosen, setChosen] = useState<string | null>(null)
  const selected = habits.find(({ block }) => block.id === chosen)

  const rows = habits
    .map((item): Row & { sort: number } => {
      const summary = summarize(item.occasions, range.first, range.last)
      const run = streaks(item.occasions.filter((o) => o.day <= end)).current
      const doneDays = item.doneDays.filter((day) => day >= range.first && day <= range.last).length
      const loose = item.shape === 'loose'
      return {
        key: item.block.id,
        label: item.block.title,
        value: loose ? null : summary.rate,
        text: loose
          ? times(doneDays)
          : `${summary.rate === null ? '–' : percent(summary.rate)}${hasStreak(item) && run > 1 ? ` · ${run} in a row` : ''}`,
        sort: loose ? -1 : (summary.rate ?? -2),
        onSelect: () => setChosen(chosen === item.block.id ? null : item.block.id),
        selected: chosen === item.block.id,
      }
    })
    .sort((a, b) => b.sort - a.sort)

  if (habits.length === 0) {
    return <p className="text-muted-foreground">No habits to show for these filters.</p>
  }

  return (
    <div className="flex flex-col gap-4">
      <Figure
        title="Habits"
        note="Done out of what was due. Choose one for its days and streaks"
        refreshing={stats.refreshing}
        chart={<RankedBars rows={rows} label="Habits by completion rate" />}
        columns={['Habit', 'Schedule', 'Rate', 'Current streak']}
        rows={habits.map((item) => {
          const summary = summarize(item.occasions, range.first, range.last)
          return [
            item.block.title,
            describeRecurrence(item.block, lists?.frequencies ?? []),
            item.shape === 'loose' ? '–' : summary.rate === null ? '–' : percent(summary.rate),
            hasStreak(item)
              ? String(streaks(item.occasions.filter((o) => o.day <= end)).current)
              : '–',
          ]
        })}
      />
      {selected && <Detail stats={stats} item={selected} preset={preset} />}
    </div>
  )
}

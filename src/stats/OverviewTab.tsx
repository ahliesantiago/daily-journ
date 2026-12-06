import { perDay, streaks, hasStreak, summarize, type BlockStats } from './engine'
import { bucketsFor, ratesPerBucket } from './buckets'
import { Figure } from './charts/Figure'
import { ColumnChart } from './charts/ColumnChart'
import { Heatmap, type Cell } from './charts/Heatmap'
import { Ramp } from './charts/Ramp'
import { stepFor } from './charts/shade'
import { StatTile } from './charts/StatTile'
import { duration, percent } from './format'
import type { Preset } from './range'
import type { Stats } from './useStats'

export function OverviewTab({
  stats,
  scoped,
  preset,
}: {
  stats: Stats
  scoped: BlockStats[]
  preset: Preset
}) {
  const { range, end } = stats
  const counted = scoped.filter(({ shape }) => shape !== 'loose')
  const totals = counted.map((item) => summarize(item.occasions, range.first, range.last))
  const done = totals.reduce((sum, item) => sum + item.done, 0)
  const missed = totals.reduce((sum, item) => sum + item.missed, 0)
  const skipped = totals.reduce((sum, item) => sum + item.skipped, 0)
  const minutes = totals.reduce((sum, item) => sum + item.minutes, 0)
  const due = done + missed + skipped
  const loose = scoped
    .filter(({ shape }) => shape === 'loose')
    .reduce(
      (sum, item) =>
        sum + item.doneDays.filter((day) => day >= range.first && day <= range.last).length,
      0,
    )

  const best = counted
    .filter(hasStreak)
    .map((item) => ({ item, current: streaks(item.occasions.filter((o) => o.day <= end)).current }))
    .sort((a, b) => b.current - a.current)[0]
  const logged = new Set(stats.entries.map((entry) => entry.logged_on)).size

  const days = perDay(counted, range.first, range.last)
  const buckets = bucketsFor(preset, range)
  const rates = ratesPerBucket(buckets, days)
  const columns = rates.map(({ bucket, done: d, due: n, rate }) => ({
    key: bucket.key,
    label: bucket.label,
    title: bucket.title,
    value: rate,
    detail: `${d} of ${n} done`,
  }))
  const cells: Cell[] = [...days.values()].map((day) => ({
    day: day.day,
    fill: stepFor(day.done / day.due),
    value: `${day.done} of ${day.due} done`,
  }))

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-5">
        <StatTile
          label="Completion rate"
          value={due ? percent(done / due) : '–'}
          detail={due ? `${done} of ${due} times` : 'Nothing was due'}
        />
        <StatTile
          label="Done"
          value={String(done + loose)}
          detail={`${skipped} skipped · ${missed} missed`}
        />
        <StatTile
          label="Time spent"
          value={duration(minutes)}
          detail="On finished blocks with times"
        />
        <StatTile
          label="Current streak"
          value={best ? String(best.current) : '–'}
          detail={best && best.current > 0 ? best.item.block.title : 'No streak running'}
        />
        <StatTile label="Metrics logged" value={`${logged} ${logged === 1 ? 'day' : 'days'}`} />
      </div>
      <Figure
        title="Completion rate"
        note={`Done out of what was due, by ${preset === 'week' || preset === 'month' ? 'day' : 'month'}`}
        refreshing={stats.refreshing}
        chart={<ColumnChart columns={columns} label={`Completion rate, ${range.title}`} />}
        columns={['Period', 'Done', 'Due', 'Rate']}
        rows={rates.map(({ bucket, done: d, due: n, rate }) => [
          bucket.title,
          String(d),
          String(n),
          rate === null ? '–' : percent(rate),
        ])}
      />
      {preset !== 'week' && (
        <Figure
          title="Every day"
          note="Darker means more of what was due was done. Grey means nothing was due"
          refreshing={stats.refreshing}
          chart={
            <>
              <Heatmap
                first={range.first}
                last={end < range.last ? end : range.last}
                cells={cells}
                weekStartsOn={stats.weekStartsOn}
                label={`Days of ${range.title} by how much was done`}
              />
              <Ramp />
            </>
          }
          columns={['Day', 'Done', 'Due']}
          rows={[...days.values()]
            .sort((a, b) => a.day.localeCompare(b.day))
            .map((day) => [day.day, String(day.done), String(day.due)])}
        />
      )}
    </div>
  )
}

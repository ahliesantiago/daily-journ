import type { Metric } from '@/data/templates'
import { Figure } from './charts/Figure'
import { Heatmap, type Cell } from './charts/Heatmap'
import { LineChart } from './charts/LineChart'
import { StatTile } from './charts/StatTile'
import { Ramp } from './charts/Ramp'
import { RankedBars } from './charts/RankedBars'
import { figuresOf, seriesOf } from './series'
import { optionFor } from '@/metrics/options'
import { describe, tally } from '@/metrics/shading'
import { swatchFills } from '@/templates/colors'
import type { Stats } from './useStats'

const round = (value: number) => Math.round(value * 10) / 10

/** A rating's color: darker for a higher score */
const shade = (value: number, max: number) =>
  `var(--viz-step-${Math.min(5, Math.max(1, Math.ceil((value / max) * 5)))})`

function MetricFigure({ metric, stats }: { metric: Metric; stats: Stats }) {
  const { range, end } = stats
  const points = seriesOf(metric, stats.entries).filter(
    (point) => point.day >= range.first && point.day <= range.last,
  )
  const figures = figuresOf(points)
  const unit = metric.unit ?? ''
  const last = end < range.last ? end : range.last

  if (points.length === 0) {
    return (
      <section aria-label={metric.name} className="rounded-xl border bg-card p-3">
        <h3 className="font-medium">{metric.name}</h3>
        <p className="text-sm text-muted-foreground">Nothing recorded in this range.</p>
      </section>
    )
  }

  if (metric.kind === 'choice') {
    const counts = tally(
      metric,
      points.map((point) => point.value),
    )
    const most = counts[0]
    const cells: Cell[] = points.map((point) => {
      const option = optionFor(metric, point.value)
      return {
        day: point.day,
        fill: option && !option.removed ? swatchFills[option.color] : swatchFills.gray,
        value: describe(metric, point.value),
        detail: point.note || undefined,
      }
    })
    return (
      <div>
        <h3 className="mb-2 font-medium">{metric.name}</h3>
        <div className="mb-3 grid grid-cols-2 gap-2 lg:grid-cols-4">
          <StatTile
            label="Most often"
            value={most?.option.label ?? '–'}
            detail={most ? `${most.days} ${most.days === 1 ? 'day' : 'days'}` : undefined}
          />
          <StatTile label="Days recorded" value={String(points.length)} />
        </div>
        <Figure
          title={`${metric.name}, by option`}
          refreshing={stats.refreshing}
          chart={
            <RankedBars
              label={`${metric.name}, by option`}
              rows={counts.map(({ option, days }) => ({
                key: String(option.id),
                label: option.label,
                value: days / points.length,
                text: `${days} ${days === 1 ? 'day' : 'days'}`,
                fill: swatchFills[option.color],
              }))}
            />
          }
          columns={['Option', 'Days']}
          rows={counts.map(({ option, days }) => [option.label, String(days)])}
        />
        <div className="mt-3">
          <Figure
            title={`${metric.name}, day by day`}
            refreshing={stats.refreshing}
            chart={
              <Heatmap
                first={range.first}
                last={last}
                cells={cells}
                weekStartsOn={stats.weekStartsOn}
                label={`${metric.name}, day by day`}
              />
            }
            columns={['Day', 'Choice', 'Note']}
            rows={points.map((point) => [point.day, describe(metric, point.value), point.note])}
          />
        </div>
      </div>
    )
  }

  const tiles = (
    <div className="mb-3 grid grid-cols-2 gap-2 lg:grid-cols-4">
      {metric.kind === 'yes_no' ? (
        <>
          <StatTile
            label="Yes"
            value={String(figures.yes)}
            detail={`Of ${figures.count} days recorded`}
          />
          <StatTile label="No" value={String(figures.count - figures.yes)} />
        </>
      ) : (
        <>
          <StatTile
            label="Average"
            value={`${round(figures.average!)}`}
            detail={unit || undefined}
          />
          <StatTile
            label="Latest"
            value={`${round(figures.latest!.value)}`}
            detail={unit || figures.latest!.day}
          />
          <StatTile label="Lowest" value={`${round(figures.lowest!)}`} />
          <StatTile label="Highest" value={`${round(figures.highest!)}`} />
        </>
      )}
    </div>
  )

  if (metric.kind === 'yes_no') {
    const cells: Cell[] = points.map((point) => ({
      day: point.day,
      fill: point.value === 1 ? 'var(--viz-series)' : 'var(--viz-axis)',
      value: point.value === 1 ? 'Yes' : 'No',
      detail: point.note || undefined,
    }))
    return (
      <div>
        <h3 className="mb-2 font-medium">{metric.name}</h3>
        {tiles}
        <Figure
          title={`${metric.name}, day by day`}
          refreshing={stats.refreshing}
          chart={
            <>
              <Heatmap
                first={range.first}
                last={last}
                cells={cells}
                weekStartsOn={stats.weekStartsOn}
                label={`${metric.name}, day by day`}
              />
              <ul className="viz mt-2 flex gap-4 text-xs text-muted-foreground">
                {[
                  ['Yes', 'var(--viz-series)'],
                  ['No', 'var(--viz-axis)'],
                ].map(([name, fill]) => (
                  <li key={name} className="flex items-center gap-1.5">
                    <span
                      aria-hidden
                      className="size-3 rounded-[3px]"
                      style={{ background: fill }}
                    />
                    {name}
                  </li>
                ))}
              </ul>
            </>
          }
          columns={['Day', 'Answer', 'Note']}
          rows={points.map((point) => [point.day, point.value === 1 ? 'Yes' : 'No', point.note])}
        />
      </div>
    )
  }

  const max = metric.rating_max ?? 0
  // A number's scale leaves some room around its values, so the line doesn't sit on an edge
  const room = Math.max((figures.highest! - figures.lowest!) * 0.15, 0.5)
  const low = metric.kind === 'rating' ? 1 : Math.floor((figures.lowest! - room) * 10) / 10
  const high = metric.kind === 'rating' ? max : Math.ceil((figures.highest! + room) * 10) / 10
  const cells: Cell[] = points.map((point) => ({
    day: point.day,
    fill: metric.kind === 'rating' ? shade(point.value, max) : null,
    value: `${round(point.value)}${metric.kind === 'rating' ? ` of ${max}` : unit ? ` ${unit}` : ''}`,
    detail: point.note || undefined,
  }))

  return (
    <div>
      <h3 className="mb-2 font-medium">{metric.name}</h3>
      {tiles}
      <Figure
        title={`${metric.name} over time`}
        refreshing={stats.refreshing}
        chart={
          <LineChart
            points={points}
            first={range.first}
            last={last}
            low={low}
            high={high}
            unit={unit}
            label={`${metric.name} over time`}
          />
        }
        columns={['Day', 'Value', 'Note']}
        rows={points.map((point) => [
          point.day,
          `${round(point.value)}${unit ? ` ${unit}` : ''}`,
          point.note,
        ])}
      />
      {metric.kind === 'rating' && range.first.slice(0, 7) !== last.slice(0, 7) && (
        <div className="mt-3">
          <Figure
            title={`${metric.name}, by color`}
            note="Darker means a higher score"
            refreshing={stats.refreshing}
            chart={
              <>
                <Heatmap
                  first={range.first}
                  last={last}
                  cells={cells}
                  weekStartsOn={stats.weekStartsOn}
                  label={`${metric.name}, by color`}
                />
                <Ramp />
              </>
            }
            columns={['Day', 'Score']}
            rows={points.map((point) => [point.day, `${round(point.value)} of ${max}`])}
          />
        </div>
      )}
    </div>
  )
}

export function MetricsTab({ stats }: { stats: Stats }) {
  const metrics = stats.metrics
  if (metrics.length === 0) return <p className="text-muted-foreground">No metrics yet.</p>
  return (
    <div className="flex flex-col gap-6">
      {metrics.map((metric) => (
        <MetricFigure key={metric.id} metric={metric} stats={stats} />
      ))}
    </div>
  )
}

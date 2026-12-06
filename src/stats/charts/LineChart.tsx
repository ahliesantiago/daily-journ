import { useRef } from 'react'
import { parseDay } from '@/calendar/dates'
import type { Point } from '../series'
import { TipText } from './TipText'
import { useTip } from './useTip'
import { useWidth } from './useWidth'

const height = 176
const top = 10
const bottom = 22
const left = 38
const right = 12
const day = 86_400_000

const shortDay = (value: string) =>
  parseDay(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })

/** A line through a metric's values, with a dot for each day that has one */
export function LineChart({
  points,
  first,
  last,
  low,
  high,
  unit,
  label,
}: {
  points: Point[]
  first: string
  last: string
  /** The lowest and highest on the scale. A rating's whole scale, or a number's own spread */
  low: number
  high: number
  unit: string
  label: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const width = useWidth(ref)
  const tip = useTip()
  const plot = height - top - bottom
  const across = width - left - right
  const span = Math.max(parseDay(last).getTime() - parseDay(first).getTime(), day)
  const x = (value: string) =>
    left + (across * (parseDay(value).getTime() - parseDay(first).getTime())) / span
  const y = (value: number) => top + plot * (1 - (value - low) / Math.max(high - low, 1e-9))
  const ticks = [low, (low + high) / 2, high]
  const format = (value: number) => `${Math.round(value * 10) / 10}`
  const line = points
    .map((point, index) => `${index ? 'L' : 'M'}${x(point.day)},${y(point.value)}`)
    .join(' ')

  return (
    <div ref={ref} className="viz relative">
      <svg role="img" aria-label={label} width={width} height={height} className="block">
        {ticks.map((tick) => (
          <g key={tick}>
            <line
              x1={left}
              x2={width - right}
              y1={y(tick)}
              y2={y(tick)}
              stroke={tick === low ? 'var(--viz-axis)' : 'var(--viz-grid)'}
              strokeWidth={1}
            />
            <text
              x={left - 6}
              y={y(tick) + 4}
              textAnchor="end"
              className="fill-muted-foreground text-[11px]"
            >
              {format(tick)}
            </text>
          </g>
        ))}
        <text x={left} y={height - 6} className="fill-muted-foreground text-[11px]">
          {shortDay(first)}
        </text>
        <text
          x={width - right}
          y={height - 6}
          textAnchor="end"
          className="fill-muted-foreground text-[11px]"
        >
          {shortDay(last)}
        </text>
        {points.length > 1 && (
          <path
            d={line}
            fill="none"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
            style={{ stroke: 'var(--viz-series)' }}
          />
        )}
        {points.map((point) => (
          <g key={point.day}>
            <circle
              cx={x(point.day)}
              cy={y(point.value)}
              r={4}
              strokeWidth={2}
              className="stroke-card"
              style={{ fill: 'var(--viz-series)' }}
            />
            {/* Each dot answers the pointer from a larger area */}
            <circle
              cx={x(point.day)}
              cy={y(point.value)}
              r={14}
              fill="transparent"
              tabIndex={0}
              aria-label={`${shortDay(point.day)}: ${format(point.value)}${unit ? ` ${unit}` : ''}`}
              className="outline-none focus-visible:stroke-ring focus-visible:stroke-2"
              {...tip.on(
                x(point.day),
                y(point.value) - 8,
                <TipText
                  value={`${format(point.value)}${unit ? ` ${unit}` : ''}`}
                  label={shortDay(point.day)}
                  detail={point.note || undefined}
                />,
              )}
            />
          </g>
        ))}
      </svg>
      {tip.box}
    </div>
  )
}

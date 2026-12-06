import { useRef } from 'react'
import { TipText } from './TipText'
import { useTip } from './useTip'
import { useWidth } from './useWidth'

export interface Column {
  key: string
  /** On the axis */
  label: string
  /** In the tooltip */
  title: string
  /** Between 0 and 1, or empty when there is nothing to show */
  value: number | null
  detail: string
}

const height = 168
const top = 8
const bottom = 22
const left = 34
const thickest = 24
const gap = 2

/** The path of a column with a rounded top and a square base */
function column(x: number, y: number, width: number, tall: number) {
  const r = Math.min(4, width / 2, tall)
  return `M${x},${y + tall} V${y + r} Q${x},${y} ${x + r},${y} H${x + width - r} Q${x + width},${y} ${x + width},${y + r} V${y + tall} Z`
}

/** One column for each step along the axis, from 0 to 100 percent */
export function ColumnChart({ columns, label }: { columns: Column[]; label: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const width = useWidth(ref)
  const tip = useTip()
  const plot = height - top - bottom
  const slot = (width - left) / Math.max(columns.length, 1)
  const thick = Math.max(2, Math.min(thickest, slot - gap))
  // Labels along the axis only where they fit side by side
  const every = Math.max(1, Math.ceil(34 / slot))
  const at = (value: number) => top + plot * (1 - value)

  return (
    <div ref={ref} className="viz relative">
      <svg role="img" aria-label={label} width={width} height={height} className="block">
        {[0, 0.5, 1].map((tick) => (
          <g key={tick}>
            <line
              x1={left}
              x2={width}
              y1={at(tick)}
              y2={at(tick)}
              stroke={tick === 0 ? 'var(--viz-axis)' : 'var(--viz-grid)'}
              strokeWidth={1}
            />
            <text
              x={left - 6}
              y={at(tick) + 4}
              textAnchor="end"
              className="fill-muted-foreground text-[11px]"
            >
              {Math.round(tick * 100)}%
            </text>
          </g>
        ))}
        {columns.map((item, index) => {
          const x = left + slot * index + (slot - thick) / 2
          const tall = item.value === null ? 0 : Math.max(plot * item.value, item.value > 0 ? 2 : 0)
          return (
            <g key={item.key}>
              {tall > 0 && (
                <path
                  d={column(x, at(0) - tall, thick, tall)}
                  style={{ fill: 'var(--viz-series)' }}
                />
              )}
              {/* The whole step answers the pointer, not only the painted column */}
              <rect
                x={left + slot * index}
                y={top}
                width={slot}
                height={plot}
                tabIndex={0}
                aria-label={`${item.title}: ${item.detail}`}
                fill="transparent"
                className="outline-none focus-visible:stroke-ring"
                {...tip.on(
                  left + slot * index + slot / 2,
                  item.value === null ? at(0) - 6 : at(0) - tall - 6,
                  <TipText
                    value={item.value === null ? 'Nothing due' : `${Math.round(item.value * 100)}%`}
                    label={item.title}
                    detail={item.value === null ? undefined : item.detail}
                  />,
                )}
              />
              {index % every === 0 && (
                <text
                  x={left + slot * index + slot / 2}
                  y={height - 6}
                  textAnchor="middle"
                  className="fill-muted-foreground text-[11px]"
                >
                  {item.label}
                </text>
              )}
            </g>
          )
        })}
      </svg>
      {tip.box}
    </div>
  )
}

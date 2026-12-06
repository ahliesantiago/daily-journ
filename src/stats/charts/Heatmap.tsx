import { useEffect, useRef, useState } from 'react'
import { addDays, parseDay, startOfWeek } from '@/calendar/dates'
import type { WeekStart } from '@/data/settings'
import { TipText } from './TipText'
import { useTip } from './useTip'

export interface Cell {
  day: string
  /** A CSS color, or empty for a day with nothing to show */
  fill: string | null
  value: string
  detail?: string
}

const size = 13
const gap = 2
const left = 28
const top = 16

const weekdayNames = (weekStartsOn: WeekStart) =>
  Array.from(
    { length: 7 },
    (_, index) => parseDay(startOfWeek('2026-12-07', weekStartsOn)).getTime() + index * 86_400_000,
  ).map((time) => new Date(time).toLocaleDateString(undefined, { weekday: 'short' }))

/** Days in columns of weeks, one square each. Wider ones scroll, ending on the latest day */
export function Heatmap({
  first,
  last,
  cells,
  weekStartsOn,
  label,
}: {
  first: string
  last: string
  cells: Cell[]
  weekStartsOn: WeekStart
  label: string
}) {
  const tip = useTip()
  const scroller = useRef<HTMLDivElement>(null)
  const [scrolled, setScrolled] = useState(0)
  const byDay = new Map(cells.map((cell) => [cell.day, cell]))
  const start = startOfWeek(first, weekStartsOn)
  const weeks = Math.ceil(
    (parseDay(last).getTime() - parseDay(start).getTime()) / (7 * 86_400_000) + 0.01,
  )
  const days = weeks * 7
  // Wide enough for the name of a month above even a single week
  const width = Math.max(left + weeks * (size + gap), left + 40)

  useEffect(() => {
    scroller.current?.scrollTo?.({ left: scroller.current.scrollWidth })
  }, [width])

  const names = weekdayNames(weekStartsOn)
  // A month's name above the first week that has a day of it, unless the next name is too near
  const named = Array.from({ length: weeks }, (_, week) => {
    const weekStart = addDays(start, week * 7)
    return { week, day: weekStart < first ? first : weekStart }
  }).filter(
    ({ week, day }, index, all) =>
      week === 0 || all[index - 1]!.day.slice(0, 7) !== day.slice(0, 7),
  )
  const months = named
    .filter((item, index) => index === named.length - 1 || named[index + 1]!.week - item.week >= 3)
    .map(({ week, day }) => ({
      week,
      name: parseDay(day).toLocaleDateString(undefined, { month: 'short' }),
    }))

  return (
    <div className="viz relative">
      <div
        ref={scroller}
        className="overflow-x-auto pb-1"
        onScroll={(event) => {
          tip.clear()
          setScrolled(event.currentTarget.scrollLeft)
        }}
      >
        <svg
          role="img"
          aria-label={label}
          width={width}
          height={top + 7 * (size + gap)}
          className="block"
        >
          {months.map(({ week, name }) => (
            <text
              key={week}
              x={left + week * (size + gap)}
              y={10}
              className="fill-muted-foreground text-[10px]"
            >
              {name}
            </text>
          ))}
          {[0, 2, 4].map((row) => (
            <text
              key={row}
              x={0}
              y={top + row * (size + gap) + size - 2}
              className="fill-muted-foreground text-[10px]"
            >
              {names[row]}
            </text>
          ))}
          {Array.from({ length: days }, (_, index) => {
            const day = addDays(start, index)
            const week = Math.floor(index / 7)
            const row = index % 7
            const inside = day >= first && day <= last
            const cell = byDay.get(day)
            const x = left + week * (size + gap)
            const y = top + row * (size + gap)
            if (!inside) return null
            return (
              <rect
                key={day}
                x={x}
                y={y}
                width={size}
                height={size}
                rx={3}
                tabIndex={0}
                aria-label={`${day}: ${cell ? `${cell.value}${cell.detail ? `, ${cell.detail}` : ''}` : 'nothing to show'}`}
                style={{ fill: cell?.fill ?? 'var(--viz-none)' }}
                className="outline-none focus-visible:stroke-ring focus-visible:stroke-2"
                {...tip.on(
                  x + size / 2 - scrolled,
                  y - 4,
                  <TipText
                    value={cell?.value ?? 'Nothing due'}
                    label={parseDay(day).toLocaleDateString(undefined, {
                      weekday: 'short',
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                    detail={cell?.detail}
                  />,
                )}
              />
            )
          })}
        </svg>
      </div>
      {tip.box}
    </div>
  )
}

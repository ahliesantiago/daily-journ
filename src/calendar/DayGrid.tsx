import { useEffect, useRef } from 'react'
import type { Block } from '@/data/blocks'
import { cn } from '@/lib/utils'
import { formatHour, formatMinutes } from './dates'
import { layoutDay } from './layout'
import type { Placement } from './occurrences'

/** Height of an hour, in pixels */
export const hourHeight = 56

/** Clicking the grid picks a time to this many minutes */
const snap = 15

export interface GridItem {
  placement: Placement
  /** Lower is more important, and sits further left when blocks overlap */
  rank: number
  /** Colors and status styling */
  className: string
}

const pad = (value: number) => String(value).padStart(2, '0')

export function DayGrid({
  day,
  items,
  nowMinutes,
  onAdd,
  onOpen,
}: {
  day: string
  items: GridItem[]
  /** Minutes after midnight, when the day shown is today */
  nowMinutes?: number
  /** Called with a start, as YYYY-MM-DDTHH:mm */
  onAdd: (startAt: string) => void
  onOpen: (block: Block) => void
}) {
  const scroller = useRef<HTMLDivElement>(null)
  const scrolled = useRef(false)

  const positioned = layoutDay(
    items.map(({ placement, rank }) => ({
      key: placement.key,
      startMinutes: placement.startMinutes,
      endMinutes: placement.endMinutes,
      rank,
    })),
  )
  const byKey = new Map(items.map((item) => [item.placement.key, item]))

  // Opens on the part of the day that matters: now, the first block, or the morning
  const earliest = items.reduce((min, item) => Math.min(min, item.placement.startMinutes), Infinity)
  const focus =
    nowMinutes !== undefined ? nowMinutes - 60 : Number.isFinite(earliest) ? earliest - 30 : 8 * 60

  useEffect(() => {
    if (scrolled.current || !scroller.current) return
    scrolled.current = true
    scroller.current.scrollTop = Math.max(0, (focus / 60) * hourHeight)
  }, [focus])

  function add(event: React.MouseEvent<HTMLDivElement>) {
    const y = event.clientY - event.currentTarget.getBoundingClientRect().top
    const minutes = Math.min(
      24 * 60 - snap,
      Math.max(0, Math.floor(((y / hourHeight) * 60) / snap) * snap),
    )
    onAdd(`${day}T${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`)
  }

  return (
    <div
      ref={scroller}
      aria-label="Hours"
      role="region"
      // Makes the scrolling area reachable with the keyboard
      tabIndex={0}
      className="h-[65dvh] min-h-80 overflow-y-auto rounded-xl border bg-card focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      <div className="relative flex" style={{ height: 24 * hourHeight }}>
        <div aria-hidden className="relative w-14 shrink-0 border-r">
          {Array.from({ length: 24 }, (_, hour) => (
            <span
              key={hour}
              className="absolute right-2 -translate-y-1/2 text-xs text-muted-foreground"
              style={{ top: hour === 0 ? 8 : hour * hourHeight }}
            >
              {hour === 0 ? '' : formatHour(hour)}
            </span>
          ))}
        </div>
        <div
          data-testid="day-grid"
          onClick={add}
          className="relative min-w-0 flex-1 cursor-pointer"
        >
          {Array.from({ length: 24 }, (_, hour) => (
            <div
              key={hour}
              aria-hidden
              className="absolute inset-x-0 border-t border-border/70"
              style={{ top: hour * hourHeight }}
            />
          ))}
          {positioned.map(({ key, startMinutes, endMinutes, column, columns }) => {
            const { placement, className } = byKey.get(key)!
            const height = Math.max(endMinutes - startMinutes, 15) * (hourHeight / 60)
            return (
              <button
                key={key}
                type="button"
                onClick={(event) => {
                  // Opens the block, not the form for a new one
                  event.stopPropagation()
                  onOpen(placement.block)
                }}
                className={cn(
                  // Buttons center their content, so this starts it at the top
                  'absolute flex flex-col justify-start overflow-hidden rounded-md border px-2 py-1 text-left text-xs leading-tight',
                  'focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
                  className,
                )}
                style={{
                  top: (startMinutes / 60) * hourHeight + 1,
                  height: height - 2,
                  left: `calc(${(column / columns) * 100}% + 2px)`,
                  width: `calc(${100 / columns}% - 4px)`,
                }}
              >
                <span className="block truncate font-medium">{placement.block.title}</span>
                {height >= 36 && (
                  <span className="block truncate opacity-80">
                    {formatMinutes(startMinutes)} – {formatMinutes(endMinutes)}
                  </span>
                )}
              </button>
            )
          })}
          {nowMinutes !== undefined && (
            <div
              aria-hidden
              data-testid="now-line"
              className="pointer-events-none absolute inset-x-0 z-10 h-px bg-destructive"
              style={{ top: (nowMinutes / 60) * hourHeight }}
            >
              <span className="absolute -top-1 -left-1 size-2 rounded-full bg-destructive" />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

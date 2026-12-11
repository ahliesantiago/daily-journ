import { useId, useState } from 'react'
import { cn } from '@/lib/utils'
import type { Bar } from './allDay'
import { CompleteButton } from './CompleteButton'
import type { Placement } from './occurrences'
import { BlockIcon } from '@/blocks/BlockIcon'

/** How many lines show before the rest wait behind a button */
const shownRows = 3

/** The blocks that last all day, at the top of the hours: one bar across the days it lasts */
export function AllDayBand({
  count,
  bars,
  look,
  onOpen,
  onToggle,
}: {
  /** How many days are on show */
  count: number
  bars: Bar[]
  look: (placement: Placement) => string
  onOpen: (bar: Bar) => void
  onToggle: (bar: Bar) => void
}) {
  const [expanded, setExpanded] = useState(false)
  const id = useId()
  const rows = bars.reduce((most, { row }) => Math.max(most, row + 1), 0)
  const hidden = Math.max(0, rows - shownRows)
  const shown = expanded ? bars : bars.filter(({ row }) => row < shownRows)
  if (bars.length === 0) return null

  return (
    <div className="p-0.5">
      <ul
        id={id}
        aria-label="All day"
        className="grid gap-0.5"
        style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
      >
        {shown.map((bar) => {
          const { placement } = bar
          return (
            <li
              key={placement.key}
              style={{ gridColumn: `${bar.first + 1} / ${bar.last + 2}`, gridRow: bar.row + 1 }}
              className={cn('flex min-w-0 items-center rounded border', look(placement))}
            >
              <button
                type="button"
                onClick={() => onOpen(bar)}
                // One line each, with long titles cut short
                className="min-w-0 flex-1 truncate rounded px-1.5 py-0.5 text-left text-xs focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none focus-visible:ring-inset"
              >
                <BlockIcon name={placement.block.icon} />
                {placement.block.title}
              </button>
              {!placement.block.auto_completes && (
                <CompleteButton
                  title={placement.block.title}
                  done={placement.status === 'completed'}
                  onToggle={() => onToggle(bar)}
                  className="mr-0.5 size-4 [&_svg]:size-3"
                />
              )}
            </li>
          )
        })}
      </ul>
      {hidden > 0 && (
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={id}
          onClick={() => setExpanded(!expanded)}
          className="mt-0.5 w-full rounded px-1.5 py-0.5 text-left text-xs text-muted-foreground hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          {expanded ? 'Show less' : `Show ${hidden} more line${hidden === 1 ? '' : 's'}`}
        </button>
      )}
    </div>
  )
}

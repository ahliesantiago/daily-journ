import { ChevronDown } from 'lucide-react'
import { useId, useState, type CSSProperties, type ReactNode } from 'react'
import type { Block } from '@/data/blocks'
import { cn } from '@/lib/utils'

function Collapsible({
  title,
  count,
  defaultOpen,
  style,
  children,
}: {
  title: string
  count: number
  defaultOpen: boolean
  /** Where it sits in the page's grid */
  style: CSSProperties
  children: ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)
  const id = useId()

  return (
    <section style={style} className="min-w-0 rounded-xl border bg-card">
      <h2>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
          className="flex w-full items-center justify-between gap-2 rounded-xl px-4 py-2.5 text-left text-sm font-medium focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          <span>
            {title} <span className="font-normal text-muted-foreground">({count})</span>
          </span>
          <ChevronDown
            aria-hidden
            className={cn(
              'size-4 text-muted-foreground transition-transform',
              open && 'rotate-180',
            )}
          />
        </button>
      </h2>
      {open && (
        <div id={id} className="border-t p-2">
          {children}
        </div>
      )}
    </section>
  )
}

export interface SideItem {
  /** Unique, since a repeating block can be in a list more than once */
  key: string
  block: Block
  className: string
}

function List({
  items,
  label,
  className,
  onOpen,
}: {
  items: SideItem[]
  label: string
  className?: string
  onOpen: (block: Block) => void
}) {
  return (
    <ul aria-label={label} className={cn('flex flex-col gap-1 overflow-y-auto', className)}>
      {items.map(({ key, block, className: look }) => (
        <li key={key}>
          <button
            type="button"
            onClick={() => onOpen(block)}
            className={cn(
              // One line each, with long titles cut short
              'h-9 w-full truncate rounded-md border px-3 text-left text-sm',
              'focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
              look,
            )}
          >
            {block.title}
          </button>
        </li>
      ))}
    </ul>
  )
}

/** Blocks with dates but no times. Above the hours on phones, beside them on larger screens */
export function NoFixedSchedule({
  items,
  onOpen,
}: {
  items: SideItem[]
  onOpen: (block: Block) => void
}) {
  // With none, the hours take the whole height
  if (items.length === 0) return null
  return (
    <Collapsible
      title="No Fixed Schedule"
      count={items.length}
      defaultOpen
      style={{ gridArea: 'unfixed' }}
    >
      {/* On phones, three blocks show at a time and the rest scroll */}
      <List
        items={items}
        label="No Fixed Schedule"
        className="max-h-[calc(3*2.25rem+0.5rem)] md:max-h-72"
        onOpen={onOpen}
      />
    </Collapsible>
  )
}

/** Blocks without a date, postponed ones included */
export function Unscheduled({
  items,
  onOpen,
}: {
  items: SideItem[]
  onOpen: (block: Block) => void
}) {
  if (items.length === 0) return null
  return (
    <Collapsible
      title="Unscheduled"
      count={items.length}
      defaultOpen={false}
      style={{ gridArea: 'unscheduled' }}
    >
      <List items={items} label="Unscheduled" className="max-h-72" onOpen={onOpen} />
    </Collapsible>
  )
}

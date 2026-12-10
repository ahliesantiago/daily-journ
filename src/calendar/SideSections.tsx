import { ChevronDown, Plus } from 'lucide-react'
import { useId, useState, type CSSProperties, type ReactNode } from 'react'
import type { Block } from '@/data/blocks'
import { cn } from '@/lib/utils'
import { carriesBlock, droppedBlock } from '@/planning/dragData'
import { Button } from '@/components/ui/button'
import { CompleteButton } from './CompleteButton'
import type { Placement } from './occurrences'
import { BlockIcon } from '@/blocks/BlockIcon'

export function Collapsible({
  title,
  count,
  defaultOpen,
  style,
  onOpenChange,
  compact,
  children,
}: {
  title: string
  count: number
  defaultOpen: boolean
  /** Where it sits in the page's grid */
  style: CSSProperties
  /** Told when it is opened or closed */
  onOpenChange?: (open: boolean) => void
  /** Less room around the title and the contents */
  compact?: boolean
  children: ReactNode
}) {
  const [open, setOpenState] = useState(defaultOpen)
  const setOpen = (next: boolean) => {
    setOpenState(next)
    onOpenChange?.(next)
  }
  const id = useId()

  return (
    <section style={style} className="min-w-0 rounded-xl border bg-card">
      <h2>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
          className={cn(
            'flex w-full items-center justify-between gap-2 rounded-xl text-left text-sm font-medium focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
            compact ? 'px-3 py-1.5' : 'px-4 py-2.5',
          )}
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
        <div id={id} className={cn('border-t', compact ? 'p-1.5' : 'p-2')}>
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
  /** The name of the block it is inside, and how many of its own sub-blocks are done */
  parentName?: string
  progress?: string
  /** The block's place on the day. Unscheduled blocks have none */
  placement?: Placement
  done: boolean
  /** A repeating block with no day has nothing to complete */
  completable: boolean
  /** What its check mark does, when that isn't completing the block */
  toggle?: () => void
  /** Adds 1 to its count, for blocks done so many times */
  count?: () => void
}

export interface Actions {
  onOpen: (item: SideItem) => void
  onToggle: (item: SideItem) => void
}

export function List({
  items,
  label,
  className,
  onOpen,
  onToggle,
}: {
  items: SideItem[]
  label: string
  className?: string
} & Actions) {
  return (
    <ul aria-label={label} className={cn('flex flex-col gap-1 overflow-y-auto', className)}>
      {items.map((item) => (
        <li
          key={item.key}
          className={cn('flex h-9 shrink-0 items-center rounded-md border', item.className)}
        >
          <button
            type="button"
            onClick={() => onOpen(item)}
            // One line each, with long titles cut short
            className="h-full min-w-0 flex-1 truncate rounded-md px-3 text-left text-sm focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none focus-visible:ring-inset"
          >
            <BlockIcon name={item.block.icon} />
            {item.block.title}
            {item.progress && <span className="ml-1.5 opacity-70">{item.progress}</span>}
            {item.parentName && (
              <span className="ml-1.5 text-xs opacity-70">in {item.parentName}</span>
            )}
          </button>
          {item.count && (
            <Button
              variant="ghost"
              size="sm"
              aria-label={`Add 1 to “${item.block.title}”`}
              onClick={item.count}
              className="mr-1 h-7 gap-0.5 px-1.5"
            >
              <Plus aria-hidden />1
            </Button>
          )}
          {item.completable && (
            <CompleteButton
              title={item.block.title}
              done={item.done}
              onToggle={() => (item.toggle ? item.toggle() : onToggle(item))}
              className="mr-2"
            />
          )}
        </li>
      ))}
    </ul>
  )
}

/** For planning: the section then also takes blocks, dropped or placed on it */
export interface DropTarget {
  /** Whether a block waits to be placed */
  placing: boolean
  onPlace: () => void
  onDropBlock: (blockId: string) => void
}

/** Blocks with dates but no times. Above the hours on phones, beside them on larger screens */
export function NoFixedSchedule({
  items,
  target,
  ...actions
}: { items: SideItem[]; target?: DropTarget } & Actions) {
  // With none, the hours take the whole height. While planning it stays, to be dropped on
  if (items.length === 0 && !target) return null
  const section = (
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
        {...actions}
      />
      {target &&
        (target.placing ? (
          <Button variant="outline" className="mt-1 w-full border-dashed" onClick={target.onPlace}>
            Place here, without a time
          </Button>
        ) : (
          <p className="px-2 py-1 text-xs text-muted-foreground">
            Drop a block here to put it on this day without a time.
          </p>
        ))}
    </Collapsible>
  )
  if (!target) return section

  return (
    <div
      data-testid="unfixed-target"
      onDragOver={(event) => {
        if (carriesBlock(event.dataTransfer)) event.preventDefault()
      }}
      onDrop={(event) => {
        const id = droppedBlock(event.dataTransfer)
        if (!id) return
        event.preventDefault()
        target.onDropBlock(id)
      }}
    >
      {section}
    </div>
  )
}

/** Blocks without a date, postponed ones included */
export function Unscheduled({ items, ...actions }: { items: SideItem[] } & Actions) {
  if (items.length === 0) return null
  return (
    <Collapsible
      title="Unscheduled"
      count={items.length}
      defaultOpen={false}
      compact
      // Under the hours, where the Daily view has its section
      style={{ gridArea: 'unfixed' }}
    >
      <List
        items={items}
        label="Unscheduled"
        className="max-h-[calc(3*2.25rem+0.5rem)] md:max-h-48"
        {...actions}
      />
    </Collapsible>
  )
}

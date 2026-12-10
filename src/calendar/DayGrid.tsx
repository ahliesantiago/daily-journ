import {
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useDraggable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragMoveEvent,
  type DragStartEvent,
  type KeyboardCoordinateGetter,
} from '@dnd-kit/core'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { carriesBlock, droppedBlock } from '@/planning/dragData'
import { moveChange, resizeChange, step, type Change } from './changes'
import { CompleteButton } from './CompleteButton'
import { formatHour, formatMinutes } from './dates'
import { arrange, type Boxed } from './nesting'
import { clock, type Placement } from './occurrences'
import { BlockIcon } from '@/blocks/BlockIcon'

/** Height of an hour, in pixels */
export const hourHeight = 56

/** Clicking the grid picks a time to this many minutes, and dragging moves in the same steps */
const snap = step

/** Height of one step, in pixels */
const stepHeight = (hourHeight * step) / 60

const dayLength = 24 * 60 * 60_000

export interface GridItem {
  placement: Placement
  /** Lower is more important, and sits further left when blocks overlap */
  rank: number
  /** Colors and status styling */
  className: string
  /** The name of the block it is inside, if any */
  parentName?: string
  /** How many of its sub-blocks are done, as "1/3" */
  progress?: string
}

const pad = (value: number) => String(value).padStart(2, '0')

export interface DayColumn {
  day: string
  items: GridItem[]
  /** Minutes after midnight, when this day is today */
  nowMinutes?: number
}

/** One block on the hours. Drag it to move it, and its bottom edge to resize it */
function GridBlock({
  day,
  sideways,
  positioned,
  item,
  resizable,
  picked,
  movable,
  onPress,
  onToggle,
  onCollapse,
  alongWith,
}: {
  day: string
  /** How far the left and right arrows move it, in widths of a day */
  sideways: number
  /** How far the block it is inside is being dragged */
  alongWith?: { x: number; y: number }
  positioned: Boxed
  item: GridItem
  resizable: boolean
  /** Whether the block is one of those chosen for quick actions */
  picked: boolean
  /** Whether it can be dragged: not while it is one of several chosen */
  movable: boolean
  /** A click or tap: opens the block, or chooses it while others are being chosen */
  onPress: (placement: Placement, event: React.MouseEvent) => void
  onToggle: (placement: Placement) => void
  onCollapse: (blockId: string) => void
}) {
  const { key, startMinutes, endMinutes, left, width, depth, inside, subBlocks, collapsed } =
    positioned
  const { covered, headroom } = positioned
  const { placement, className, parentName, progress } = item
  const { title } = placement.block
  // Taken apart here, as the linter reads `move.setNodeRef` as a ref being used while rendering
  const {
    setNodeRef,
    setActivatorNodeRef,
    attributes: moveAttributes,
    listeners: moveListeners,
    transform: moveTransform,
    isDragging: moving,
  } = useDraggable({ id: `move:${day}:${key}`, data: { sideways }, disabled: !movable })
  const {
    setNodeRef: setHandleRef,
    attributes: resizeAttributes,
    listeners: resizeListeners,
    transform: resizeTransform,
    isDragging: resizing,
  } = useDraggable({
    id: `resize:${day}:${key}`,
    data: { sideways },
    disabled: !resizable || !movable,
  })

  // While dragging, the block follows in the steps it will be saved in
  const snapped = (pixels: number) => Math.round(pixels / stepHeight) * stepHeight
  const shiftX = moveTransform?.x ?? alongWith?.x
  const shiftY = snapped(moveTransform?.y ?? alongWith?.y ?? 0)
  const stretch = snapped(resizeTransform?.y ?? 0)
  const lowered = headroom * (hourHeight / 60)
  // Starting lower keeps its end where it belongs, as far as it still has room to be read
  const baseHeight = Math.max(
    Math.max(endMinutes - startMinutes, step) * (hourHeight / 60) - lowered,
    lowered ? stepHeight + 4 : stepHeight,
  )
  const height = Math.max(stepHeight, baseHeight + stretch)
  /** A quarter-hour block has room for its title and little else */
  const tiny = height < 24
  const shiftMinutes = (shiftY / hourHeight) * 60
  const stretchMinutes = (stretch / hourHeight) * 60

  return (
    <div
      ref={setNodeRef}
      data-testid="grid-block"
      data-picked={picked || undefined}
      className={cn(
        'absolute overflow-hidden rounded-md border text-xs leading-tight',
        picked && 'ring-2 ring-primary ring-offset-1 ring-offset-card',
        // Drawn over another block, which shows through a little
        depth > 0 && 'bg-clip-padding shadow-md backdrop-blur-sm',
        depth > 0 && !placement.status && 'opacity-90',
        (moving || resizing || alongWith) && 'shadow-lg',
        (moving || resizing) && 'z-20',
        className,
      )}
      style={{
        top: (startMinutes / 60) * hourHeight + 1 + lowered + shiftY,
        height: height - 2,
        left: `calc(${left * 100}% + 2px)`,
        width: `calc(${width * 100}% - 4px)`,
        zIndex: moving || resizing ? undefined : alongWith ? 21 + depth : depth + 1,
        transform: shiftX === undefined ? undefined : `translateX(${shiftX}px)`,
      }}
    >
      <button
        ref={setActivatorNodeRef}
        {...moveAttributes}
        {...moveListeners}
        type="button"
        aria-pressed={picked || undefined}
        onClick={(event) => {
          // Opens the block, not the form for a new one
          event.stopPropagation()
          onPress(placement, event)
        }}
        // Buttons center their content, so this starts it at the top
        className={cn(
          subBlocks > 0 ? 'pl-7' : 'pl-1.5',
          // Room for the check mark, which blocks that complete by themselves don't have
          placement.block.auto_completes ? 'pr-1' : 'pr-7',
          'flex size-full touch-manipulation flex-col text-left select-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none focus-visible:ring-inset',
          tiny ? 'justify-center py-0 text-[10px] leading-none' : 'justify-start py-1',
        )}
      >
        <span className="block w-full truncate font-medium">
          <BlockIcon name={placement.block.icon} />
          {title}
          {progress && <span className="ml-1.5 font-normal opacity-70">{progress}</span>}
        </span>
        {height >= 36 && !covered && (
          <span className="block w-full truncate opacity-80">
            {formatMinutes(startMinutes + shiftMinutes)} –{' '}
            {formatMinutes(endMinutes + shiftMinutes + stretchMinutes)}
          </span>
        )}
        {height >= 50 && collapsed && (
          <span className="block w-full truncate opacity-80">
            {subBlocks} {subBlocks === 1 ? 'sub-block' : 'sub-blocks'} hidden
          </span>
        )}
        {height >= 50 && parentName && !inside && !covered && (
          <span className="block w-full truncate opacity-80">in {parentName}</span>
        )}
      </button>
      {subBlocks > 0 && (
        <button
          type="button"
          aria-label={`${collapsed ? 'Expand' : 'Collapse'} sub-blocks of “${title}”`}
          aria-expanded={!collapsed}
          onClick={(event) => {
            event.stopPropagation()
            onCollapse(placement.block.id)
          }}
          className="absolute top-0.5 left-1 flex size-5 items-center justify-center rounded focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          {collapsed ? (
            <ChevronRight aria-hidden className="size-4" />
          ) : (
            <ChevronDown aria-hidden className="size-4" />
          )}
        </button>
      )}
      {!placement.block.auto_completes && (
        <CompleteButton
          title={title}
          done={placement.status === 'completed'}
          onToggle={() => onToggle(placement)}
          className={cn('absolute right-1', tiny ? 'top-0 size-2.5 [&_svg]:size-2' : 'top-0.5')}
        />
      )}
      {resizable && (
        <button
          ref={setHandleRef}
          {...resizeAttributes}
          {...resizeListeners}
          type="button"
          aria-label={`Resize “${title}”`}
          onClick={(event) => event.stopPropagation()}
          className={cn(
            'absolute inset-x-0 bottom-0 flex cursor-ns-resize touch-none items-center justify-center focus-visible:bg-ring/50 focus-visible:outline-none',
            // Leaves most of a tiny block free to drag and read
            tiny ? 'h-1' : 'h-2',
          )}
        >
          {!tiny && <span aria-hidden className="h-0.5 w-6 rounded-full bg-current opacity-30" />}
        </button>
      )}
    </div>
  )
}

/** `move:2026-12-07:key` into its parts */
function readId(id: string | number) {
  const [kind, day, ...key] = String(id).split(':')
  return { kind, day: day!, key: key.join(':') }
}

/** The hours of one or more days, side by side, with their blocks */
export function DayGrid({
  columns,
  header,
  allDay,
  focusColumn = 0,
  fill,
  onAdd,
  onOpen,
  onToggle,
  onChange,
  selection,
  related,
  isCollapsed,
  onCollapse,
  carriedBy,
  placing,
  onDropBlock,
}: {
  /** Choosing blocks for quick actions. Without it, blocks only open and move */
  selection?: {
    /** Whether blocks are being chosen */
    active: boolean
    picked: (placement: Placement, day: string) => boolean
    /** Adds the block to those chosen, or takes it away */
    toggle: (placement: Placement, day: string) => void
    /** Starts choosing with this block, as when it is held down */
    begin: (placement: Placement, day: string) => void
    /** Dragging stops while several are chosen */
    movable: (placement: Placement, day: string) => boolean
  }
  /** While a block waits to be placed, taps reach the hours even over other blocks */
  placing?: boolean
  /** Called when a block from the planning list is dropped on a time */
  onDropBlock?: (blockId: string, startAt: string) => void
  columns: DayColumn[]
  /** On phones, takes the height its surroundings give it */
  fill?: boolean
  /** What goes above each day's hours. Shown with more than one day */
  header?: (day: string) => ReactNode
  /** The all-day blocks, across the width of the days, under their names */
  allDay?: ReactNode
  /** On phones, the day to scroll to when the week doesn't fit */
  focusColumn?: number
  /** Whether two blocks are linked */
  related: (a: string, b: string) => boolean
  isCollapsed: (blockId: string) => boolean
  onCollapse: (blockId: string) => void
  /** The keys of the blocks that move when this one does */
  carriedBy: (placement: Placement, day: string) => string[]
  /** Called with a start, as YYYY-MM-DDTHH:mm */
  onAdd: (startAt: string) => void
  onOpen: (placement: Placement, day: string) => void
  onToggle: (placement: Placement, day: string) => void
  /**
   * Called when a block is moved, resized, or put in another column or day. `held` is for a
   * drag that starts with a press and hold, or while blocks are being chosen: it waits to be
   * saved
   */
  onChange: (placement: Placement, change: Change, day: string, held: boolean) => void
}) {
  const several = columns.length > 1
  const elements = useRef(new Map<string, HTMLDivElement>())
  /** A block being moved takes the ones inside it along, as it goes */
  const [group, setGroup] = useState<{ keys: Set<string>; x: number; y: number } | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const scrolled = useRef(false)
  /** Whether the drag in progress began with a touch, which is a press and hold */
  const touched = useRef(false)
  /** A finger lifted after holding still sends a click, which should not open the block */
  const quiet = useRef(false)

  const days = columns.map((column) => {
    const positioned = arrange(
      column.items.map(({ placement, rank }) => ({
        key: placement.key,
        blockId: placement.block.id,
        parentId: placement.block.parent_id,
        startMinutes: placement.startMinutes,
        endMinutes: placement.endMinutes,
        rank,
        pane: placement.pane,
      })),
      related,
      isCollapsed,
    )
    const byKey = new Map(column.items.map((item) => [item.placement.key, item]))
    return { ...column, positioned, byKey }
  })

  const find = (id: string | number) => {
    const { day, key } = readId(id)
    const column = days.find((item) => item.day === day)
    const spot = column?.positioned.find((item) => item.key === key)
    const placement = column?.byKey.get(key)?.placement
    return column && spot && placement ? { column, spot, placement } : null
  }

  // Opens on the part of the day that matters: now, the first block, or the morning
  const now = columns.find((column) => column.nowMinutes !== undefined)?.nowMinutes
  const earliest = columns
    .flatMap((column) => column.items)
    .reduce((min, item) => Math.min(min, item.placement.startMinutes), Infinity)
  const focus = now !== undefined ? now - 60 : Number.isFinite(earliest) ? earliest - 30 : 8 * 60
  const focusDay = columns[focusColumn]?.day

  useEffect(() => {
    if (scrolled.current || !scroller.current) return
    scrolled.current = true
    scroller.current.scrollTop = Math.max(0, (focus / 60) * hourHeight)
    const column = focusDay ? elements.current.get(focusDay) : undefined
    if (column) scroller.current.scrollLeft = focusColumn * column.clientWidth
  }, [focus, focusColumn, focusDay])

  const dayWidth = (day: string) => elements.current.get(day)?.clientWidth ?? 0

  // With the keyboard: Space picks a block up, the arrows move it, and Space puts it down.
  // Enter still opens it
  const keyboardMove: KeyboardCoordinateGetter = (event, { currentCoordinates, context }) => {
    const { x, y } = currentCoordinates
    const share = (context.active?.data.current?.sideways as number) ?? 1
    const sideways = dayWidth(columns[0]!.day) * share
    if (event.code === 'ArrowUp') return { x, y: y - stepHeight }
    if (event.code === 'ArrowDown') return { x, y: y + stepHeight }
    if (event.code === 'ArrowLeft') return { x: x - sideways, y }
    if (event.code === 'ArrowRight') return { x: x + sideways, y }
    return undefined
  }
  const sensors = useSensors(
    // A few pixels of movement tell a drag from a click
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    // On touch screens, press and hold to drag, so swiping still scrolls
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    useSensor(KeyboardSensor, {
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space', 'Enter'] },
      coordinateGetter: keyboardMove,
    }),
  )

  function start({ active, activatorEvent }: DragStartEvent) {
    touched.current = 'touches' in activatorEvent
    const found = find(active.id)
    // Dragging a block after another one moves on to it, and the first one's move still waits
    const choose = touched.current || selection?.active
    if (choose && found && selection && !selection.picked(found.placement, found.column.day)) {
      selection.begin(found.placement, found.column.day)
    }
  }

  function press(placement: Placement, day: string, event: React.MouseEvent) {
    if (quiet.current) return
    if (selection && (selection.active || event.shiftKey || event.metaKey || event.ctrlKey)) {
      selection.toggle(placement, day)
    } else onOpen(placement, day)
  }

  function follow({ active, delta }: DragMoveEvent) {
    if (readId(active.id).kind !== 'move') return
    const found = find(active.id)
    const keys = found ? carriedBy(found.placement, found.column.day) : []
    if (keys.length) setGroup({ keys: new Set(keys), x: delta.x, y: delta.y })
  }

  function drop({ active, delta }: DragEndEvent) {
    setGroup(null)
    const held = touched.current || Boolean(selection?.active)
    if (touched.current) {
      quiet.current = true
      window.setTimeout(() => (quiet.current = false), 400)
    }
    touched.current = false
    const found = find(active.id)
    if (!found) return
    const { column, spot, placement } = found

    const minutes = Math.round(delta.y / stepHeight) * step
    if (readId(active.id).kind === 'resize') {
      const change = resizeChange(placement, minutes)
      if (change) onChange(placement, change, column.day, held)
      return
    }
    const width = dayWidth(column.day)
    const index = days.indexOf(column)
    const across = several && width ? Math.round(delta.x / width) : 0
    const shifted = Math.min(days.length - 1, Math.max(0, index + across)) - index
    let change = moveChange(placement, minutes, shifted)
    // Short of another day, a sideways drag picks a place among the blocks it overlaps
    if (!shifted && spot.columns > 1 && width) {
      const moved = Math.round(delta.x / (width * spot.width))
      const pane = Math.min(spot.columns - 1, Math.max(0, spot.column + moved))
      if (pane !== spot.column) change = { ...change, pane }
    }
    if (change) onChange(placement, change, column.day, held)
  }

  /** What screen readers hear while dragging */
  const named = (id: string | number) => {
    const action = readId(id).kind === 'resize' ? 'resizing' : 'moving'
    return `${action} ${find(id)?.placement.block.title ?? 'a block'}`
  }
  const announcements = {
    onDragStart: ({ active }: { active: { id: string | number } }) => `Started ${named(active.id)}`,
    onDragOver: () => undefined,
    onDragEnd: ({ active }: { active: { id: string | number } }) => `Finished ${named(active.id)}`,
    onDragCancel: ({ active }: { active: { id: string | number } }) =>
      `Stopped ${named(active.id)}`,
  }
  const screenReaderInstructions = {
    draggable:
      'Press Enter to open. To move or resize, press Space, use the arrow keys, then press Space again. Escape cancels.',
  }

  /** The time at a point on a day's hours, as YYYY-MM-DDTHH:mm */
  function timeAt(day: string, event: React.MouseEvent<HTMLDivElement>) {
    const y = event.clientY - event.currentTarget.getBoundingClientRect().top
    const minutes = Math.min(
      24 * 60 - snap,
      Math.max(0, Math.floor(((y / hourHeight) * 60) / snap) * snap),
    )
    return `${day}T${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`
  }

  return (
    <div
      ref={scroller}
      aria-label="Hours"
      role="region"
      // Makes the scrolling area reachable with the keyboard
      tabIndex={0}
      className={cn(
        // Its own layers stay inside it, below the navigation bar and dialogs
        'isolate h-[calc(100dvh-12rem)] min-h-96 rounded-xl border bg-card max-md:-mx-3 max-md:rounded-none max-md:border-x-0 md:h-full md:min-h-80 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
        several ? 'overflow-auto' : 'overflow-y-auto',
        fill && 'max-md:h-full max-md:min-h-0',
      )}
    >
      {/* Phones show three days of a week at a time, and scroll sideways for the rest */}
      <div className={cn(several && 'w-[calc((100%_-_2.75rem)*7/3_+_2.75rem)] md:w-full')}>
        {(header || allDay) && (
          <div className="sticky top-0 z-40 border-b bg-card">
            {header && (
              <div className="flex">
                <div className="sticky left-0 z-10 w-11 shrink-0 border-r bg-card md:w-14" />
                {columns.map((column) => (
                  <div key={column.day} className="min-w-0 flex-1 border-r last:border-r-0">
                    {header(column.day)}
                  </div>
                ))}
              </div>
            )}
            {allDay && (
              <div className={cn('flex', header && 'border-t')}>
                <div className="sticky left-0 z-10 w-11 shrink-0 border-r bg-card md:w-14" />
                <div className="min-w-0 flex-1">{allDay}</div>
              </div>
            )}
          </div>
        )}
        <div className="relative flex" style={{ height: 24 * hourHeight }}>
          <div
            aria-hidden
            data-testid="hour-labels"
            className="sticky left-0 z-30 w-11 shrink-0 border-r bg-card md:w-14"
          >
            {Array.from({ length: 24 }, (_, hour) => (
              <span
                key={hour}
                className="absolute right-1 -translate-y-1/2 text-[11px] whitespace-nowrap text-muted-foreground md:right-2 md:text-xs"
                style={{ top: hour === 0 ? 8 : hour * hourHeight }}
              >
                {hour === 0 ? '' : formatHour(hour)}
              </span>
            ))}
          </div>
          <DndContext
            sensors={sensors}
            onDragStart={start}
            onDragMove={follow}
            onDragEnd={drop}
            onDragCancel={() => setGroup(null)}
            accessibility={{ announcements, screenReaderInstructions }}
          >
            {days.map((column) => (
              <div
                key={column.day}
                ref={(element) => {
                  if (element) elements.current.set(column.day, element)
                  else elements.current.delete(column.day)
                }}
                data-testid="day-grid"
                data-day={column.day}
                onClick={(event) => {
                  // While choosing, a tap on the hours is not a new block
                  if (!selection?.active) onAdd(timeAt(column.day, event))
                }}
                onDragOver={(event) => {
                  if (onDropBlock && carriesBlock(event.dataTransfer)) event.preventDefault()
                }}
                onDrop={(event) => {
                  const id = droppedBlock(event.dataTransfer)
                  if (!id || !onDropBlock) return
                  event.preventDefault()
                  onDropBlock(id, timeAt(column.day, event))
                }}
                className={cn(
                  'relative min-w-0 flex-1 cursor-pointer border-r last:border-r-0',
                  placing && '[&_[data-testid=grid-block]]:pointer-events-none',
                )}
              >
                {Array.from({ length: 24 }, (_, hour) => (
                  <div
                    key={hour}
                    aria-hidden
                    className="absolute inset-x-0 border-t border-border/70"
                    style={{ top: hour * hourHeight }}
                  />
                ))}
                {column.positioned.map((spot) => {
                  const item = column.byKey.get(spot.key)!
                  const { from, length } = item.placement
                  return (
                    <GridBlock
                      key={spot.key}
                      day={column.day}
                      // A week moves by days. A single day moves among overlapping blocks
                      sideways={several ? 1 : spot.width}
                      positioned={spot}
                      item={item}
                      // Only where the block's real end is on this day
                      resizable={
                        from.getTime() + length * 60_000 <=
                        clock(column.day, null).getTime() + dayLength
                      }
                      picked={selection?.picked(item.placement, column.day) ?? false}
                      movable={selection?.movable(item.placement, column.day) ?? true}
                      onPress={(placement, event) => press(placement, column.day, event)}
                      onToggle={(placement) => onToggle(placement, column.day)}
                      onCollapse={onCollapse}
                      alongWith={group?.keys.has(spot.key) ? group : undefined}
                    />
                  )
                })}
                {column.nowMinutes !== undefined && (
                  <div
                    aria-hidden
                    data-testid="now-line"
                    className="pointer-events-none absolute inset-x-0 z-10 h-px bg-destructive"
                    style={{ top: (column.nowMinutes / 60) * hourHeight }}
                  >
                    <span className="absolute -top-1 -left-1 size-2 rounded-full bg-destructive" />
                  </div>
                )}
              </div>
            ))}
          </DndContext>
        </div>
      </div>
    </div>
  )
}

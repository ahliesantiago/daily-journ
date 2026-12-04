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
  type KeyboardCoordinateGetter,
} from '@dnd-kit/core'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { moveChange, resizeChange, step, type Change } from './changes'
import { CompleteButton } from './CompleteButton'
import { formatHour, formatMinutes } from './dates'
import { arrange, type Boxed } from './nesting'
import { clock, type Placement } from './occurrences'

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

/** One block on the hours. Drag it to move it, and its bottom edge to resize it */
function GridBlock({
  positioned,
  item,
  resizable,
  onOpen,
  onToggle,
  onCollapse,
  alongWith,
}: {
  /** How far the block it is inside is being dragged */
  alongWith?: { x: number; y: number }
  positioned: Boxed
  item: GridItem
  resizable: boolean
  onOpen: (placement: Placement) => void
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
  } = useDraggable({ id: `move:${key}`, data: { width } })
  const {
    setNodeRef: setHandleRef,
    attributes: resizeAttributes,
    listeners: resizeListeners,
    transform: resizeTransform,
    isDragging: resizing,
  } = useDraggable({ id: `resize:${key}`, data: { width }, disabled: !resizable })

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
      className={cn(
        'absolute overflow-hidden rounded-md border text-xs leading-tight',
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
        onClick={(event) => {
          // Opens the block, not the form for a new one
          event.stopPropagation()
          onOpen(placement)
        }}
        // Buttons center their content, so this starts it at the top
        className={cn(
          subBlocks > 0 ? 'pl-7' : 'pl-2',
          'flex size-full touch-manipulation flex-col pr-7 text-left select-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none focus-visible:ring-inset',
          tiny ? 'justify-center py-0 text-[10px] leading-none' : 'justify-start py-1',
        )}
      >
        <span className="block w-full truncate font-medium">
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
      <CompleteButton
        title={title}
        done={placement.status === 'completed'}
        onToggle={() => onToggle(placement)}
        className={cn('absolute right-1', tiny ? 'top-0 size-2.5 [&_svg]:size-2' : 'top-0.5')}
      />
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

export function DayGrid({
  day,
  items,
  nowMinutes,
  onAdd,
  onOpen,
  onToggle,
  onChange,
  related,
  isCollapsed,
  onCollapse,
  carriedBy,
}: {
  /** The keys of the blocks that move when this one does */
  carriedBy: (placement: Placement) => string[]
  day: string
  items: GridItem[]
  /** Whether two blocks are linked */
  related: (a: string, b: string) => boolean
  isCollapsed: (blockId: string) => boolean
  onCollapse: (blockId: string) => void
  /** Minutes after midnight, when the day shown is today */
  nowMinutes?: number
  /** Called with a start, as YYYY-MM-DDTHH:mm */
  onAdd: (startAt: string) => void
  onOpen: (placement: Placement) => void
  onToggle: (placement: Placement) => void
  /** Called when a block is moved, resized or put in another column */
  onChange: (placement: Placement, change: Change) => void
}) {
  const grid = useRef<HTMLDivElement>(null)
  /** A block being moved takes the ones inside it along, as it goes */
  const [group, setGroup] = useState<{ keys: Set<string>; x: number; y: number } | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const scrolled = useRef(false)

  const positioned = arrange(
    items.map(({ placement, rank }) => ({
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

  const pixels = (width: number) => (grid.current?.clientWidth ?? 0) * width

  // With the keyboard: Space picks a block up, the arrows move it, and Space puts it down.
  // Enter still opens it
  const keyboardMove: KeyboardCoordinateGetter = (event, { currentCoordinates, context }) => {
    const { x, y } = currentCoordinates
    const sideways = pixels((context.active?.data.current?.width as number) ?? 1)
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

  function follow({ active, delta }: DragMoveEvent) {
    const id = String(active.id)
    if (!id.startsWith('move:')) return
    const placement = byKey.get(id.slice('move:'.length))?.placement
    const keys = placement ? carriedBy(placement) : []
    if (keys.length) setGroup({ keys: new Set(keys), x: delta.x, y: delta.y })
  }

  function drop({ active, delta }: DragEndEvent) {
    setGroup(null)
    const [kind, ...rest] = String(active.id).split(':')
    const key = rest.join(':')
    const spot = positioned.find((item) => item.key === key)
    const placement = byKey.get(key)?.placement
    if (!spot || !placement) return

    const minutes = Math.round(delta.y / stepHeight) * step
    if (kind === 'resize') {
      const change = resizeChange(placement, minutes)
      if (change) onChange(placement, change)
      return
    }
    let change = moveChange(placement, minutes)
    const width = pixels(spot.width)
    const moved = width ? Math.round(delta.x / width) : 0
    const column = Math.min(spot.columns - 1, Math.max(0, spot.column + moved))
    if (column !== spot.column) change = { ...change, pane: column }
    if (change) onChange(placement, change)
  }

  /** What screen readers hear while dragging */
  const named = (id: string | number) => {
    const key = String(id).slice(String(id).indexOf(':') + 1)
    const action = String(id).startsWith('resize:') ? 'resizing' : 'moving'
    return `${action} ${byKey.get(key)?.placement.block.title ?? 'a block'}`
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
          ref={grid}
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
          <DndContext
            sensors={sensors}
            onDragMove={follow}
            onDragEnd={drop}
            onDragCancel={() => setGroup(null)}
            accessibility={{ announcements, screenReaderInstructions }}
          >
            {positioned.map((spot) => {
              const item = byKey.get(spot.key)!
              const { from, length } = item.placement
              return (
                <GridBlock
                  key={spot.key}
                  positioned={spot}
                  item={item}
                  // Only where the block's real end is on this day
                  resizable={
                    from.getTime() + length * 60_000 <= clock(day, null).getTime() + dayLength
                  }
                  onOpen={onOpen}
                  onToggle={onToggle}
                  onCollapse={onCollapse}
                  alongWith={group?.keys.has(spot.key) ? group : undefined}
                />
              )
            })}
          </DndContext>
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

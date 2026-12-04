import {
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useDraggable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type KeyboardCoordinateGetter,
} from '@dnd-kit/core'
import { useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'
import { moveChange, resizeChange, step, type Change } from './changes'
import { CompleteButton } from './CompleteButton'
import { formatHour, formatMinutes } from './dates'
import { layoutDay, type Positioned } from './layout'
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
}

const pad = (value: number) => String(value).padStart(2, '0')

/** One block on the hours. Drag it to move it, and its bottom edge to resize it */
function GridBlock({
  positioned,
  item,
  resizable,
  onOpen,
  onToggle,
}: {
  positioned: Positioned
  item: GridItem
  resizable: boolean
  onOpen: (placement: Placement) => void
  onToggle: (placement: Placement) => void
}) {
  const { key, startMinutes, endMinutes, column, columns } = positioned
  const { placement, className } = item
  const { title } = placement.block
  // Taken apart here, as the linter reads `move.setNodeRef` as a ref being used while rendering
  const {
    setNodeRef,
    setActivatorNodeRef,
    attributes: moveAttributes,
    listeners: moveListeners,
    transform: moveTransform,
    isDragging: moving,
  } = useDraggable({ id: `move:${key}`, data: { columns } })
  const {
    setNodeRef: setHandleRef,
    attributes: resizeAttributes,
    listeners: resizeListeners,
    transform: resizeTransform,
    isDragging: resizing,
  } = useDraggable({ id: `resize:${key}`, data: { columns }, disabled: !resizable })

  // While dragging, the block follows in the steps it will be saved in
  const snapped = (pixels: number) => Math.round(pixels / stepHeight) * stepHeight
  const shiftY = snapped(moveTransform?.y ?? 0)
  const stretch = snapped(resizeTransform?.y ?? 0)
  const baseHeight = Math.max(endMinutes - startMinutes, step) * (hourHeight / 60)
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
        (moving || resizing) && 'z-20 shadow-lg',
        className,
      )}
      style={{
        top: (startMinutes / 60) * hourHeight + 1 + shiftY,
        height: height - 2,
        left: `calc(${(column / columns) * 100}% + 2px)`,
        width: `calc(${100 / columns}% - 4px)`,
        transform: moveTransform ? `translateX(${moveTransform.x}px)` : undefined,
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
          'flex size-full touch-manipulation flex-col pr-7 pl-2 text-left select-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none focus-visible:ring-inset',
          tiny ? 'justify-center py-0 text-[10px] leading-none' : 'justify-start py-1',
        )}
      >
        <span className="block w-full truncate font-medium">{title}</span>
        {height >= 36 && (
          <span className="block w-full truncate opacity-80">
            {formatMinutes(startMinutes + shiftMinutes)} –{' '}
            {formatMinutes(endMinutes + shiftMinutes + stretchMinutes)}
          </span>
        )}
      </button>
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
}: {
  day: string
  items: GridItem[]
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
  const scroller = useRef<HTMLDivElement>(null)
  const scrolled = useRef(false)

  const positioned = layoutDay(
    items.map(({ placement, rank }) => ({
      key: placement.key,
      startMinutes: placement.startMinutes,
      endMinutes: placement.endMinutes,
      rank,
      pane: placement.pane,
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

  const columnWidth = (columns: number) => (grid.current?.clientWidth ?? 0) / columns

  // With the keyboard: Space picks a block up, the arrows move it, and Space puts it down.
  // Enter still opens it
  const keyboardMove: KeyboardCoordinateGetter = (event, { currentCoordinates, context }) => {
    const { x, y } = currentCoordinates
    const sideways = columnWidth((context.active?.data.current?.columns as number) ?? 1)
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

  function drop({ active, delta }: DragEndEvent) {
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
    const width = columnWidth(spot.columns)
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
            onDragEnd={drop}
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

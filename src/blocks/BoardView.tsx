import {
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import { useRef, useState } from 'react'
import type { Block } from '@/data/blocks'
import { cn } from '@/lib/utils'
import { BlockCard } from './BlockCard'
import type { Group, GroupBy } from './grouping'
import { moveBlock } from './moveBlock'
import type { Chosen } from './useChosen'
import type { TemplateLists } from './useTemplateLists'

function Card({
  block,
  group,
  lists,
  chosen,
  onPress,
}: {
  block: Block
  group: string
  lists: TemplateLists
  chosen?: Chosen
  onPress: (block: Block, event: React.MouseEvent) => void
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `${group}:${block.id}`,
    data: { block, group },
    // Not while several are chosen
    disabled: chosen ? !chosen.movable(block) : false,
  })
  const picked = chosen?.picked(block) ?? false

  return (
    <li
      ref={setNodeRef}
      style={{ transform: transform ? `translate(${transform.x}px, ${transform.y}px)` : undefined }}
      className={cn('relative touch-manipulation', isDragging && 'z-20 opacity-80')}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-pressed={chosen?.active ? picked : undefined}
        onClick={(event) => onPress(block, event)}
        className={cn(
          'w-full cursor-grab rounded-lg border bg-card p-2.5 text-left shadow-xs select-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
          picked && 'ring-2 ring-primary ring-offset-1 ring-offset-background',
        )}
      >
        <BlockCard block={block} lists={lists} />
      </button>
    </li>
  )
}

function Column({
  group,
  lists,
  chosen,
  onPress,
}: {
  group: Group
  lists: TemplateLists
  chosen?: Chosen
  onPress: (block: Block, event: React.MouseEvent) => void
}) {
  const { setNodeRef, isOver } = useDroppable({ id: group.key })

  return (
    <section
      ref={setNodeRef}
      aria-label={group.label}
      className={cn(
        'flex w-72 shrink-0 flex-col rounded-xl border bg-muted/40 p-2',
        isOver && 'ring-2 ring-primary',
      )}
    >
      <h2 className="mb-2 px-1 text-sm font-medium">
        {group.label}{' '}
        <span className="font-normal text-muted-foreground">({group.items.length})</span>
      </h2>
      <ul className="flex min-h-12 flex-col gap-2">
        {group.items.map((block) => (
          <Card
            key={block.id}
            block={block}
            group={group.key}
            lists={lists}
            chosen={chosen}
            onPress={onPress}
          />
        ))}
      </ul>
    </section>
  )
}

/** Columns of cards, one for each group. Dragging a card to another column changes it */
export function BoardView({
  groups,
  by,
  lists,
  chosen,
  onOpen,
  onHold,
  onMoved,
}: {
  /** Choosing cards for quick actions */
  chosen?: Chosen
  /**
   * Called instead of saving when a card is moved by a press and hold, or while cards are
   * chosen: the move waits to be saved. It says which card, and from and to which column
   */
  onHold?: (block: Block, from: string, to: string) => void
  groups: Group[]
  by: GroupBy
  lists: TemplateLists
  onOpen: (block: Block) => void
  /** Called once a card has been moved, so the lists can be loaded again */
  onMoved: () => Promise<unknown>
}) {
  const [error, setError] = useState('')
  /** Whether the drag in progress began with a touch, which is a press and hold */
  const touched = useRef(false)
  /** A finger lifted after a hold sends a click, which should not open the card */
  const quiet = useRef(false)
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // Press and hold, so scrolling the board sideways still works
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    useSensor(KeyboardSensor),
  )

  function start({ active, activatorEvent }: DragStartEvent) {
    touched.current = 'touches' in activatorEvent
    const { block } = active.data.current as { block: Block }
    if (touched.current && chosen && !chosen.active) chosen.begin(block)
  }

  function press(block: Block, event: React.MouseEvent) {
    if (quiet.current) return
    if (chosen && (chosen.active || event.shiftKey || event.metaKey || event.ctrlKey)) {
      chosen.toggle(block)
    } else onOpen(block)
  }

  async function end({ active, over }: DragEndEvent) {
    const { block, group } = active.data.current as { block: Block; group: string }
    const held = touched.current || Boolean(chosen?.active)
    if (touched.current) {
      quiet.current = true
      window.setTimeout(() => (quiet.current = false), 400)
    }
    touched.current = false
    if (!over || over.id === group) return
    if (held && onHold) return onHold(block, group, String(over.id))
    setError('')
    try {
      await moveBlock(block, by, group, String(over.id), lists)
      await onMoved()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong')
    }
  }

  return (
    <div>
      {error && (
        <p role="alert" className="mb-2 text-sm text-destructive">
          {error}
        </p>
      )}
      <DndContext sensors={sensors} onDragStart={start} onDragEnd={(event) => void end(event)}>
        <div className="-mx-3 flex items-start gap-3 overflow-x-auto px-3 pb-3 md:mx-0 md:px-0">
          {groups.map((group) => (
            <Column key={group.key} group={group} lists={lists} chosen={chosen} onPress={press} />
          ))}
        </div>
      </DndContext>
    </div>
  )
}

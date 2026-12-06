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
} from '@dnd-kit/core'
import { useState } from 'react'
import type { Block } from '@/data/blocks'
import { cn } from '@/lib/utils'
import { BlockCard } from './BlockCard'
import type { Group, GroupBy } from './grouping'
import { moveBlock } from './moveBlock'
import type { TemplateLists } from './useTemplateLists'

function Card({
  block,
  group,
  lists,
  onOpen,
}: {
  block: Block
  group: string
  lists: TemplateLists
  onOpen: (block: Block) => void
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `${group}:${block.id}`,
    data: { block, group },
  })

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
        onClick={() => onOpen(block)}
        className="w-full cursor-grab rounded-lg border bg-card p-2.5 text-left shadow-xs focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <BlockCard block={block} lists={lists} />
      </button>
    </li>
  )
}

function Column({
  group,
  lists,
  onOpen,
}: {
  group: Group
  lists: TemplateLists
  onOpen: (block: Block) => void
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
          <Card key={block.id} block={block} group={group.key} lists={lists} onOpen={onOpen} />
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
  onOpen,
  onMoved,
}: {
  groups: Group[]
  by: GroupBy
  lists: TemplateLists
  onOpen: (block: Block) => void
  /** Called once a card has been moved, so the lists can be loaded again */
  onMoved: () => Promise<unknown>
}) {
  const [error, setError] = useState('')
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // Press and hold, so scrolling the board sideways still works
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    useSensor(KeyboardSensor),
  )

  async function end({ active, over }: DragEndEvent) {
    const { block, group } = active.data.current as { block: Block; group: string }
    if (!over || over.id === group) return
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
      <DndContext sensors={sensors} onDragEnd={(event) => void end(event)}>
        <div className="-mx-3 flex items-start gap-3 overflow-x-auto px-3 pb-3 md:mx-0 md:px-0">
          {groups.map((group) => (
            <Column key={group.key} group={group} lists={lists} onOpen={onOpen} />
          ))}
        </div>
      </DndContext>
    </div>
  )
}

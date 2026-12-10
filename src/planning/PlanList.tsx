import { Plus } from 'lucide-react'
import { useId, useState } from 'react'
import { describeRecurrence } from '@/blocks/recurrence'
import type { TemplateLists } from '@/blocks/useTemplateLists'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { CompleteButton } from '@/calendar/CompleteButton'
import type { Block } from '@/data/blocks'
import { cn } from '@/lib/utils'
import { colorClass } from '@/templates/colors'
import { blockData } from './dragData'
import type { Offer } from './plan'
import { BlockIcon } from '@/blocks/BlockIcon'

function describe(offer: Offer, lists: TemplateLists | undefined, progress: string) {
  const { block, here } = offer
  const when =
    describeRecurrence(block, lists?.frequencies ?? []) ||
    (block.start_date ? 'Dated' : block.start_time ? 'Postponed' : 'No date')
  return [
    lists?.types.find((type) => type.id === block.type_id)?.name,
    when,
    here.length > 0 && 'Already on this day',
    progress,
  ]
    .filter(Boolean)
    .join(' · ')
}

/** What a row can do on the day besides being placed */
export interface RowActions {
  /** Adds 1 to its count */
  count?: () => void
  /** Ticks it as done on the day, or takes the tick away */
  toggle?: () => void
  done: boolean
}

/** The blocks that can be put on the day: tick several, pick one to place, or drag it */
export function PlanList({
  offers,
  lists,
  progress,
  draggable,
  placingId,
  ticked,
  onTick,
  onPick,
  onAddTicked,
  actions,
  listClassName,
}: {
  offers: Offer[]
  lists: TemplateLists | undefined
  progress: (block: Block) => string
  /** With a mouse, blocks can be dragged onto the day */
  draggable: boolean
  /** The block waiting to be placed */
  placingId: string | undefined
  ticked: string[]
  onTick: (id: string) => void
  onPick: (offer: Offer) => void
  onAddTicked: () => void
  /** Counting or ticking a block on the day, for habits that have no set days */
  actions?: (block: Block) => RowActions | undefined
  /** Limits how tall the list of rows gets */
  listClassName?: string
}) {
  const id = useId()
  const [search, setSearch] = useState('')
  const [type, setType] = useState('')

  const shown = offers.filter(
    ({ block }) =>
      (!type || block.type_id === type) &&
      block.title.toLowerCase().includes(search.trim().toLowerCase()),
  )
  const chosen = offers.filter(({ block }) => ticked.includes(block.id)).length

  return (
    <div className="flex min-h-0 flex-col gap-2">
      {/* One row of controls, so the list takes little height under the hours */}
      <div className="flex gap-2">
        <Input
          aria-label="Search blocks"
          placeholder="Search…"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <label htmlFor={`${id}-type`} className="sr-only">
          Type
        </label>
        <select
          id={`${id}-type`}
          value={type}
          onChange={(event) => setType(event.target.value)}
          className="h-9 shrink-0 rounded-md border border-input bg-card px-2 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm"
        >
          <option value="">All types</option>
          {lists?.types.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
        <Button className="shrink-0" disabled={chosen === 0} onClick={onAddTicked}>
          Add to day{chosen > 0 && ` (${chosen})`}
        </Button>
      </div>
      {shown.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {offers.length === 0 ? 'Nothing waiting to be planned.' : 'No blocks match.'}
        </p>
      ) : (
        <ul
          aria-label="Available blocks"
          className={cn('flex min-h-0 flex-col gap-1.5 overflow-y-auto', listClassName)}
        >
          {shown.map((offer) => {
            const { block } = offer
            const category = lists?.categories.find((item) => block.category_ids.includes(item.id))
            const row = actions?.(block)
            return (
              <li
                key={block.id}
                draggable={draggable}
                onDragStart={(event) => {
                  event.dataTransfer.setData(blockData, block.id)
                  event.dataTransfer.effectAllowed = 'copyMove'
                }}
                className={cn(
                  'flex items-center gap-2 rounded-md border pl-3',
                  category ? colorClass(category.color) : 'bg-primary/15',
                  draggable && 'cursor-grab',
                  placingId === block.id && 'ring-2 ring-primary',
                )}
              >
                <input
                  type="checkbox"
                  aria-label={`Select “${block.title}”`}
                  checked={ticked.includes(block.id)}
                  onChange={() => onTick(block.id)}
                  className="size-4 shrink-0"
                />
                <button
                  type="button"
                  aria-pressed={placingId === block.id}
                  title={
                    draggable
                      ? 'Drag onto the day, or click and then click a time'
                      : 'Tap, then tap a time on the day'
                  }
                  onClick={() => onPick(offer)}
                  className="min-w-0 flex-1 rounded-md py-2 pr-3 pl-1 text-left focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none focus-visible:ring-inset"
                >
                  <span className="block truncate text-sm font-medium">
                    <BlockIcon name={block.icon} />
                    {block.title}
                  </span>
                  <span className="block text-xs opacity-80">
                    {describe(offer, lists, progress(block))}
                  </span>
                </button>
                {row?.count && (
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Add 1 to “${block.title}”`}
                    onClick={row.count}
                    className="h-7 shrink-0 gap-0.5 px-1.5"
                  >
                    <Plus aria-hidden />1
                  </Button>
                )}
                {row?.toggle && (
                  <CompleteButton
                    title={block.title}
                    done={row.done}
                    onToggle={row.toggle}
                    className="mr-2 shrink-0"
                  />
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

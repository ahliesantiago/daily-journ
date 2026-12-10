import type { TemplateLists } from '@/blocks/useTemplateLists'
import type { Block } from '@/data/blocks'
import { cn } from '@/lib/utils'
import { useLongPress } from '@/lib/useLongPress'
import { CompleteButton } from './CompleteButton'
import { describeTime } from './look'
import type { Placement } from './occurrences'
import { BlockIcon } from '@/blocks/BlockIcon'

/** Choosing blocks for quick actions, for the lists that offer it */
export interface ListSelection {
  active: boolean
  picked: (placement: Placement) => boolean
  toggle: (placement: Placement) => void
  /** Starts choosing with this block, as when it is held down */
  begin: (placement: Placement) => void
}

function Row({
  item,
  lists,
  look,
  parentName,
  selection,
  onOpen,
  onToggle,
}: {
  item: Placement
  lists: TemplateLists | undefined
  look: (placement: Placement) => string
  parentName: (block: Block) => string | undefined
  selection?: ListSelection
  onOpen: (placement: Placement) => void
  onToggle: (placement: Placement) => void
}) {
  const hold = useLongPress(() => selection && !selection.active && selection.begin(item))
  const type = lists?.types.find((entry) => entry.id === item.block.type_id)
  const parent = parentName(item.block)
  const details = [describeTime(item), type?.name, parent && `in ${parent}`].filter(Boolean)
  const picked = selection?.picked(item) ?? false

  return (
    <li
      className={cn(
        'flex items-center gap-2 rounded-md border',
        look(item),
        picked && 'ring-2 ring-primary ring-offset-1 ring-offset-background',
      )}
    >
      <button
        type="button"
        aria-pressed={selection?.active ? picked : undefined}
        {...hold.props}
        onClick={(event) => {
          if (hold.ignoreClick()) return
          if (selection && (selection.active || event.shiftKey || event.metaKey || event.ctrlKey)) {
            selection.toggle(item)
          } else onOpen(item)
        }}
        className={cn(
          'min-w-0 flex-1 rounded-md px-3 py-2 text-left focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none focus-visible:ring-inset',
          selection && 'select-none',
        )}
      >
        <span className="block truncate text-sm font-medium">
          <BlockIcon name={item.block.icon} />
          {item.block.title}
        </span>
        <span className="block truncate text-xs opacity-80">{details.join(' · ')}</span>
      </button>
      {!item.block.auto_completes && (
        <CompleteButton
          title={item.block.title}
          done={item.status === 'completed'}
          onToggle={() => onToggle(item)}
          className="mr-3"
        />
      )}
    </li>
  )
}

/** The blocks of one day, one under another, each with its time and a check mark */
export function DayList({
  label,
  items,
  lists,
  look,
  parentName,
  selection,
  onOpen,
  onToggle,
}: {
  label: string
  items: Placement[]
  lists: TemplateLists | undefined
  look: (placement: Placement) => string
  parentName: (block: Block) => string | undefined
  selection?: ListSelection
  onOpen: (placement: Placement) => void
  onToggle: (placement: Placement) => void
}) {
  return (
    <ul aria-label={label} className="flex flex-col gap-1.5">
      {items.map((item) => (
        <Row
          key={item.key}
          item={item}
          lists={lists}
          look={look}
          parentName={parentName}
          selection={selection}
          onOpen={onOpen}
          onToggle={onToggle}
        />
      ))}
    </ul>
  )
}

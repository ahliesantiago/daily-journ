import type { TemplateLists } from '@/blocks/useTemplateLists'
import type { Block } from '@/data/blocks'
import { cn } from '@/lib/utils'
import { CompleteButton } from './CompleteButton'
import { describeTime } from './look'
import type { Placement } from './occurrences'

/** The blocks of one day, one under another, each with its time and a check mark */
export function DayList({
  label,
  items,
  lists,
  look,
  parentName,
  onOpen,
  onToggle,
}: {
  label: string
  items: Placement[]
  lists: TemplateLists | undefined
  look: (placement: Placement) => string
  parentName: (block: Block) => string | undefined
  onOpen: (placement: Placement) => void
  onToggle: (placement: Placement) => void
}) {
  return (
    <ul aria-label={label} className="flex flex-col gap-1.5">
      {items.map((item) => {
        const type = lists?.types.find((entry) => entry.id === item.block.type_id)
        const parent = parentName(item.block)
        const details = [describeTime(item), type?.name, parent && `in ${parent}`].filter(Boolean)
        return (
          <li
            key={item.key}
            className={cn('flex items-center gap-2 rounded-md border', look(item))}
          >
            <button
              type="button"
              onClick={() => onOpen(item)}
              className="min-w-0 flex-1 rounded-md px-3 py-2 text-left focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none focus-visible:ring-inset"
            >
              <span className="block truncate text-sm font-medium">{item.block.title}</span>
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
      })}
    </ul>
  )
}

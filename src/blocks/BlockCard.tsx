import type { Block } from '@/data/blocks'
import { cn } from '@/lib/utils'
import { colorClass } from '@/templates/colors'
import { blockStatus } from '@/calendar/events'
import { describeSchedule } from './format'
import { describeRecurrence } from './recurrence'
import { statusLabels, type BlockStatus } from './statusStyles'
import type { TemplateLists } from './useTemplateLists'
import { BlockIcon } from './BlockIcon'

/** A block on a card: its title, when it is, how it repeats, and its priority and categories */
export function BlockCard({ block, lists }: { block: Block; lists: TemplateLists }) {
  const priority = lists.priorities.find((item) => item.id === block.priority_id)
  const status = blockStatus(block) as BlockStatus | null
  const categories = lists.categories.filter((item) => block.category_ids.includes(item.id))
  const repeats = describeRecurrence(block, lists.frequencies)

  return (
    <span
      className={cn(
        'flex flex-col gap-1 text-left',
        (status === 'completed' || status === 'cancelled') && 'opacity-60',
      )}
    >
      <span className={cn('font-medium', status === 'completed' && 'line-through')}>
        <BlockIcon name={block.icon} />
        {block.title}
      </span>
      <span className="text-xs text-muted-foreground">
        {[
          block.recurrence_kind === 'none' || block.start_date ? describeSchedule(block) : '',
          repeats,
          status && statusLabels[status],
        ]
          .filter(Boolean)
          .join(' · ')}
      </span>
      {(categories.length > 0 || (priority && !priority.is_none)) && (
        <span className="flex flex-wrap gap-1">
          {priority && !priority.is_none && (
            <span className="rounded-full border px-2 py-0.5 text-xs">{priority.name}</span>
          )}
          {categories.map((item) => (
            <span
              key={item.id}
              className={cn('rounded-full px-2 py-0.5 text-xs font-medium', colorClass(item.color))}
            >
              {item.name}
            </span>
          ))}
        </span>
      )}
    </span>
  )
}

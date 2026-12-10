import { addDays, longDay } from '@/calendar/dates'
import type { Block } from '@/data/blocks'
import { isAllDay } from './allDay'
import { cn } from '@/lib/utils'
import { colorClass } from '@/templates/colors'
import { formatTime } from './format'
import { groupBlocks, type GroupBy } from './grouping'
import type { TemplateLists } from './useTemplateLists'
import { BlockIcon } from './BlockIcon'

/** "Today", "Tomorrow", or the day itself */
function heading(day: string, today: string) {
  if (day === today) return 'Today'
  if (day === addDays(today, 1)) return 'Tomorrow'
  return longDay(day)
}

/** Dated blocks in the order they come, under their days, each with its group as a label */
export function TimelineView({
  items,
  by,
  lists,
  today,
  onOpen,
}: {
  items: Block[]
  by: GroupBy
  lists: TemplateLists
  today: string
  onOpen: (block: Block) => void
}) {
  const dated = items
    .filter((block) => block.start_date)
    .sort(
      (a, b) =>
        a.start_date!.localeCompare(b.start_date!) ||
        (a.start_time ?? '').localeCompare(b.start_time ?? ''),
    )
  const undated = items.length - dated.length
  // What each block is labeled with: its place in the grouping
  const labels = new Map<string, { label: string; color?: string }[]>()
  if (by !== 'none') {
    for (const group of groupBlocks(dated, by, lists, {}, false)) {
      for (const block of group.items) {
        labels.set(block.id, [
          ...(labels.get(block.id) ?? []),
          { label: group.label, color: group.color },
        ])
      }
    }
  }
  const days = [...new Set(dated.map((block) => block.start_date!))]

  if (dated.length === 0) {
    return <p className="text-muted-foreground">No dated blocks to show.</p>
  }

  return (
    <div className="flex max-w-2xl flex-col gap-4">
      {days.map((day) => {
        const here = dated.filter((block) => block.start_date === day)
        const overdue = day < today && here.some((block) => !block.status)
        return (
          <section key={day} aria-label={heading(day, today)}>
            <h2 className="mb-1.5 flex items-baseline gap-2 text-sm font-medium">
              {heading(day, today)}
              {overdue && <span className="text-xs font-normal text-destructive">Overdue</span>}
            </h2>
            <ul className="flex flex-col gap-1.5 border-l-2 pl-3">
              {here.map((block) => (
                <li key={block.id}>
                  <button
                    type="button"
                    onClick={() => onOpen(block)}
                    className="flex w-full flex-wrap items-baseline gap-x-2 gap-y-1 rounded-lg border bg-card px-3 py-2 text-left hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                  >
                    {block.start_time && (
                      <span className="text-xs text-muted-foreground">
                        {isAllDay(block) ? 'All day' : formatTime(block.start_time)}
                      </span>
                    )}
                    <span
                      className={cn(
                        'font-medium',
                        block.status === 'completed' && 'text-muted-foreground line-through',
                      )}
                    >
                      <BlockIcon name={block.icon} />
                      {block.title}
                    </span>
                    {(labels.get(block.id) ?? []).map((item) => (
                      <span
                        key={item.label}
                        className={cn(
                          'rounded-full px-2 py-0.5 text-xs',
                          item.color ? colorClass(item.color) : 'border',
                        )}
                      >
                        {item.label}
                      </span>
                    ))}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
      {undated > 0 && (
        <p className="text-sm text-muted-foreground">
          {undated} {undated === 1 ? 'block has' : 'blocks have'} no date, so it isn’t on the
          timeline.
        </p>
      )}
    </div>
  )
}

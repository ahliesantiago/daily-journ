import { ChevronLeft, ChevronRight } from 'lucide-react'
import { daysFrom, mediumDay, parseDay } from '@/calendar/dates'
import { Button } from '@/components/ui/button'
import type { Block } from '@/data/blocks'
import { cn } from '@/lib/utils'
import { colorClass } from '@/templates/colors'
import { ganttDays } from './ganttWindow'
import { groupBlocks, type GroupBy } from './grouping'
import type { TemplateLists } from './useTemplateLists'
import { BlockIcon } from './BlockIcon'

const dayWidth = 32

/** Blocks as bars across their dates, in rows under their groups. It scrolls sideways */
export function GanttView({
  items,
  by,
  lists,
  first,
  today,
  onMove,
  onOpen,
}: {
  items: Block[]
  by: GroupBy
  lists: TemplateLists
  /** The first day shown */
  first: string
  today: string
  /** Shows a window starting this many days later, or earlier when negative */
  onMove: (days: number) => void
  onOpen: (block: Block) => void
}) {
  const days = daysFrom(first, ganttDays)
  const last = days.at(-1)!
  const width = ganttDays * dayWidth
  const dated = items.filter(
    (block) =>
      block.start_date && block.start_date <= last && (block.end_date ?? block.start_date) >= first,
  )
  const groups = groupBlocks(dated, by, lists, {}, false)
  const offset = (day: string) =>
    Math.round((parseDay(day).getTime() - parseDay(first).getTime()) / 86_400_000)

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="icon-sm" aria-label="Earlier" onClick={() => onMove(-14)}>
          <ChevronLeft aria-hidden />
        </Button>
        <Button variant="outline" size="icon-sm" aria-label="Later" onClick={() => onMove(14)}>
          <ChevronRight aria-hidden />
        </Button>
        <span className="text-sm font-medium">
          {mediumDay(first)} – {mediumDay(last)}
        </span>
      </div>
      <div className="overflow-x-auto rounded-xl border bg-card">
        <div style={{ minWidth: width + 160 }}>
          <div className="flex border-b text-center text-[11px] text-muted-foreground">
            <div className="sticky left-0 z-10 w-40 shrink-0 border-r bg-card" />
            <div className="relative flex" style={{ width }} aria-hidden>
              {days.map((day) => {
                const weekday = parseDay(day).getDay()
                return (
                  <span
                    key={day}
                    style={{ width: dayWidth }}
                    className={cn(
                      'py-1',
                      (weekday === 0 || weekday === 6) && 'bg-muted/60',
                      day === today && 'font-semibold text-primary',
                    )}
                  >
                    {Number(day.slice(8)) === 1
                      ? parseDay(day).toLocaleDateString(undefined, { month: 'short' })
                      : Number(day.slice(8))}
                  </span>
                )
              })}
            </div>
          </div>
          {groups.length === 0 && (
            <p className="p-3 text-sm text-muted-foreground">No dated blocks in these weeks.</p>
          )}
          {groups.map((group) => (
            <section key={group.key} aria-label={group.label}>
              {by !== 'none' && (
                <h2 className="sticky left-0 border-b bg-muted/40 px-3 py-1 text-xs font-medium">
                  {group.label}
                </h2>
              )}
              <ul>
                {group.items.map((block) => {
                  const from = Math.max(0, offset(block.start_date!))
                  const to = Math.min(ganttDays - 1, offset(block.end_date ?? block.start_date!))
                  const category = lists.categories.find((item) =>
                    block.category_ids.includes(item.id),
                  )
                  return (
                    <li key={block.id} className="flex border-b last:border-0">
                      <button
                        type="button"
                        onClick={() => onOpen(block)}
                        className="sticky left-0 z-10 w-40 shrink-0 truncate border-r bg-card px-3 py-1.5 text-left text-sm focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none focus-visible:ring-inset"
                      >
                        <BlockIcon name={block.icon} />
                        {block.title}
                      </button>
                      <div className="relative h-8" style={{ width }}>
                        {/* A line for today */}
                        {offset(today) >= 0 && offset(today) < ganttDays && (
                          <span
                            aria-hidden
                            className="absolute inset-y-0 w-px bg-primary/40"
                            style={{ left: offset(today) * dayWidth + dayWidth / 2 }}
                          />
                        )}
                        <button
                          type="button"
                          title={`${block.title}, ${block.start_date}${block.end_date && block.end_date !== block.start_date ? ` to ${block.end_date}` : ''}`}
                          aria-label={`${block.title} on the chart`}
                          onClick={() => onOpen(block)}
                          style={{
                            left: from * dayWidth + 2,
                            width: (to - from + 1) * dayWidth - 4,
                          }}
                          className={cn(
                            'absolute top-1.5 h-5 truncate rounded px-1.5 text-left text-xs leading-5 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
                            category ? colorClass(category.color) : 'bg-primary/20 text-foreground',
                            block.status === 'completed' && 'opacity-50',
                          )}
                        >
                          {to > from ? block.title : ''}
                        </button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </div>
  )
}

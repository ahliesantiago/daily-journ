import { Ban, CalendarArrowDown, SkipForward } from 'lucide-react'
import type { BlockStatus } from '@/blocks/statusStyles'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { BacklogItem } from './backlog'
import { CompleteButton } from './CompleteButton'
import { formatMinutes, parseDay } from './dates'
import { BlockIcon } from '@/blocks/BlockIcon'

/** When it was, such as "Mon 7 Dec, 10:00" */
function whenOf({ day, placement }: BacklogItem) {
  const date = parseDay(day).toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })
  return placement.kind === 'timed' ? `${date}, ${formatMinutes(placement.startMinutes)}` : date
}

/**
 * The Backlog: what is over and was never marked, the latest first. Each can be completed on
 * its day, moved to today, skipped or cancelled, or opened
 */
export function BacklogList({
  items,
  look,
  onOpen,
  onComplete,
  onMoveToToday,
  onMark,
}: {
  items: BacklogItem[]
  look: (item: BacklogItem) => string
  onOpen: (item: BacklogItem) => void
  onComplete: (item: BacklogItem) => void
  onMoveToToday: (item: BacklogItem) => void
  onMark: (item: BacklogItem, status: BlockStatus) => void
}) {
  if (items.length === 0) {
    return <p className="px-2 py-1 text-xs text-muted-foreground">Nothing left undone.</p>
  }
  return (
    <ul
      aria-label="Backlog"
      // Three rows on phones, and more on larger screens, then the rest scroll
      className="flex max-h-[calc(3*2.25rem+0.5rem)] flex-col gap-1 overflow-y-auto md:max-h-48"
    >
      {items.map((item) => {
        const { title } = item.block
        return (
          <li
            key={item.key}
            className={cn('flex h-9 shrink-0 items-center rounded-md border', look(item))}
          >
            <button
              type="button"
              onClick={() => onOpen(item)}
              className="flex h-full min-w-0 flex-1 items-baseline gap-1.5 rounded-md px-3 text-left text-sm focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none focus-visible:ring-inset"
            >
              <span className="truncate">
                <BlockIcon name={item.block.icon} />
                {title}
              </span>
              <span className="shrink-0 text-xs opacity-70">{whenOf(item)}</span>
            </button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Move “${title}” to today`}
              title="Move to today"
              onClick={() => onMoveToToday(item)}
              className="size-7"
            >
              <CalendarArrowDown aria-hidden />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Skip “${title}”`}
              title="Skip"
              onClick={() => onMark(item, 'skipped')}
              className="size-7"
            >
              <SkipForward aria-hidden />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Cancel “${title}”`}
              title="Cancel"
              onClick={() => onMark(item, 'cancelled')}
              className="size-7"
            >
              <Ban aria-hidden />
            </Button>
            <CompleteButton
              title={title}
              done={false}
              onToggle={() => onComplete(item)}
              className="mr-2 ml-1"
            />
          </li>
        )
      })}
    </ul>
  )
}

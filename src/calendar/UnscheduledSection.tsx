import { useId, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { carriesBlock, droppedBlock } from '@/planning/dragData'
import { Button } from '@/components/ui/button'
import { Collapsible, List, type Actions, type DropTarget, type SideItem } from './SideSections'

type Tab = 'unfixed' | 'waiting' | 'backlog'

/**
 * Unscheduled, under the hours of a day: the blocks on it without a time, in a second tab the
 * blocks to plan into it, such as habits without set days, and in a third what was left undone
 * before today. It starts closed, on the first tab
 */
export function UnscheduledSection({
  unfixed,
  waitingCount,
  waiting,
  backlogCount,
  backlog,
  target,
  onOpenChange,
  ...actions
}: {
  /** The day's blocks with no fixed schedule */
  unfixed: SideItem[]
  waitingCount: number
  /** The list of blocks waiting to be put on the day */
  waiting: ReactNode
  backlogCount: number
  /** What is over and was never marked */
  backlog: ReactNode
  /** Putting a block on the day without a time */
  target?: DropTarget
  onOpenChange?: (open: boolean) => void
} & Actions) {
  const [tab, setTab] = useState<Tab>('unfixed')
  const id = useId()
  const tabs: [Tab, string, number][] = [
    ['unfixed', 'No Fixed Time', unfixed.length],
    ['waiting', 'To Plan', waitingCount],
    ['backlog', 'Backlog', backlogCount],
  ]

  return (
    <Collapsible
      title="Unscheduled"
      count={unfixed.length + waitingCount + backlogCount}
      // Closed, so the hours have the most room until it is opened
      defaultOpen={false}
      compact
      style={{ gridArea: 'unfixed' }}
      onOpenChange={onOpenChange}
    >
      {target?.placing && (
        <Button
          variant="outline"
          size="sm"
          className="mb-1.5 w-full border-dashed"
          onClick={target.onPlace}
        >
          Place here, without a time
        </Button>
      )}
      <div role="tablist" aria-label="Unscheduled" className="mb-1.5 flex gap-1">
        {tabs.map(([key, label, count]) => (
          <button
            key={key}
            type="button"
            role="tab"
            id={`${id}-${key}-tab`}
            aria-selected={tab === key}
            aria-controls={`${id}-${key}`}
            onClick={() => setTab(key)}
            // A block dragged onto No Fixed Time goes on the day without a time
            onDragOver={(event) => {
              if (key === 'unfixed' && target && carriesBlock(event.dataTransfer)) {
                event.preventDefault()
              }
            }}
            onDrop={(event) => {
              const blockId = key === 'unfixed' && target && droppedBlock(event.dataTransfer)
              if (!blockId) return
              event.preventDefault()
              target.onDropBlock(blockId)
            }}
            data-testid={key === 'unfixed' ? 'unfixed-target' : undefined}
            className={cn(
              'rounded-md px-2.5 py-1 text-xs font-medium focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
              tab === key
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-accent',
            )}
          >
            {label} ({count})
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${id}-${tab}`} aria-labelledby={`${id}-${tab}-tab`}>
        {tab === 'unfixed' ? (
          unfixed.length > 0 ? (
            // Three rows on phones, and more on larger screens, then the rest scroll
            <List
              items={unfixed}
              label="No Fixed Time"
              className="max-h-[calc(3*2.25rem+0.5rem)] md:max-h-48"
              {...actions}
            />
          ) : (
            <p className="px-2 py-1 text-xs text-muted-foreground">
              Nothing on this day without a time.
            </p>
          )
        ) : tab === 'waiting' ? (
          waiting
        ) : (
          backlog
        )}
      </div>
    </Collapsible>
  )
}

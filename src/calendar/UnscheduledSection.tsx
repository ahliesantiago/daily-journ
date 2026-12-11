import { useId, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Collapsible, List, type Actions, type SideItem } from './SideSections'

type Tab = 'unfixed' | 'backlog'

/**
 * Unscheduled, under the hours of a day: To Plan, the blocks on it that have no time yet, and
 * Backlog, what was left undone before today. It starts closed, on the first tab
 */
export function UnscheduledSection({
  unfixed,
  backlogCount,
  backlog,
  onOpenChange,
  ...actions
}: {
  /** The day's blocks with no fixed time */
  unfixed: SideItem[]
  backlogCount: number
  /** What is over and was never marked */
  backlog: ReactNode
  onOpenChange?: (open: boolean) => void
} & Actions) {
  const [tab, setTab] = useState<Tab>('unfixed')
  const id = useId()
  const tabs: [Tab, string, number][] = [
    ['unfixed', 'To Plan', unfixed.length],
    ['backlog', 'Backlog', backlogCount],
  ]

  return (
    <Collapsible
      title="Unscheduled"
      count={unfixed.length + backlogCount}
      // Closed, so the hours have the most room until it is opened
      defaultOpen={false}
      compact
      style={{ gridArea: 'unfixed' }}
      onOpenChange={onOpenChange}
    >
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
              label="To Plan"
              className="max-h-[calc(3*2.25rem+0.5rem)] md:max-h-48"
              {...actions}
            />
          ) : (
            <p className="px-2 py-1 text-xs text-muted-foreground">
              Nothing on this day without a time.
            </p>
          )
        ) : (
          backlog
        )}
      </div>
    </Collapsible>
  )
}

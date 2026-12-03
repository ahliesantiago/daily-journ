import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useState } from 'react'
import { statusClass, type BlockStatus } from '@/blocks/statusStyles'
import type { TemplateLists } from '@/blocks/useTemplateLists'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { blocks, type Block } from '@/data/blocks'
import { defaultSettings, type Settings } from '@/data/settings'
import { useSettings } from '@/data/useSettings'
import { cn } from '@/lib/utils'
import { colorClass } from '@/templates/colors'
import { BlockDialog, type BlockDialogState } from './BlockDialog'
import { addDays, longDay, toDay } from './dates'
import { DayGrid, type GridItem } from './DayGrid'
import { placementsOnDay } from './occurrences'
import { NoFixedSchedule, Unscheduled, type SideItem } from './SideSections'
import { useNow } from './useNow'

/** Without a priority, a block counts as the least important */
const unranked = 999

const displayKeys = {
  completed: 'completedDisplay',
  skipped: 'skippedDisplay',
  cancelled: 'cancelledDisplay',
} as const satisfies Record<BlockStatus, keyof Settings>

export function DailyView({
  day,
  onDayChange,
  lists,
}: {
  day: string
  onDayChange: (day: string) => void
  lists: TemplateLists | undefined
}) {
  const settings = useSettings().data ?? defaultSettings
  const now = useNow()
  const [dialog, setDialog] = useState<BlockDialogState | null>(null)
  const [showHidden, setShowHidden] = useState(false)

  const dayQuery = useQuery({
    queryKey: ['blocks', 'day', day],
    queryFn: () => blocks.listForDay(day),
  })
  // The same list as the Unscheduled filter on the Blocks page
  const unscheduledQuery = useQuery({
    queryKey: ['blocks', 'unscheduled'],
    queryFn: () => blocks.list('unscheduled'),
  })

  const ranks = new Map(lists?.priorities.map((priority) => [priority.id, priority.position]))
  const rankOf = (block: Block) => (block.priority_id && ranks.get(block.priority_id)) || unranked

  /** How a block looks, or null when the settings hide it */
  function look(block: Block) {
    const category = lists?.categories.find((item) => block.category_ids.includes(item.id))
    const colors = category ? colorClass(category.color) : 'bg-primary/15 text-foreground'
    const status = block.status as BlockStatus | null
    if (!status) return `${colors} border-black/10 dark:border-white/10`

    const display = settings[displayKeys[status]]
    // A hidden block that is shown anyway looks set aside
    const status_ = statusClass(display === 'hide' ? 'gray_out' : display, status)
    return `${colors} border-black/10 dark:border-white/10 ${status_}`
  }

  const isHidden = (block: Block) =>
    Boolean(block.status && settings[displayKeys[block.status as BlockStatus]] === 'hide')

  const placements = (dayQuery.data ?? []).flatMap((block) =>
    placementsOnDay(block, day, settings.defaultDurationMinutes),
  )
  const unscheduled = unscheduledQuery.data ?? []
  const hiddenCount =
    placements.filter(({ block }) => isHidden(block)).length + unscheduled.filter(isHidden).length
  const shown = (block: Block) => showHidden || !isHidden(block)

  const gridItems: GridItem[] = placements
    .filter(({ kind, block }) => kind === 'timed' && shown(block))
    .map((placement) => ({
      placement,
      rank: rankOf(placement.block),
      className: look(placement.block),
    }))
  const unfixed: SideItem[] = placements
    .filter(({ kind, block }) => kind === 'unfixed' && shown(block))
    .map(({ key, block }) => ({ key, block, className: look(block) }))
  const unscheduledItems: SideItem[] = unscheduled
    .filter(shown)
    .map((block) => ({ key: block.id, block, className: look(block) }))

  const today = toDay(now)
  const nowMinutes = day === today ? now.getHours() * 60 + now.getMinutes() : undefined

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          size="icon"
          aria-label="Previous day"
          onClick={() => onDayChange(addDays(day, -1))}
        >
          <ChevronLeft aria-hidden />
        </Button>
        <Button
          variant="outline"
          size="icon"
          aria-label="Next day"
          onClick={() => onDayChange(addDays(day, 1))}
        >
          <ChevronRight aria-hidden />
        </Button>
        <Button variant="outline" disabled={day === today} onClick={() => onDayChange(today)}>
          Today
        </Button>
        <Input
          type="date"
          aria-label="Go to date"
          value={day}
          // Ignores a cleared field, since a day is always shown
          onChange={(event) => event.target.value && onDayChange(event.target.value)}
          className="w-auto min-w-0"
        />
        <Button
          className="ml-auto"
          disabled={!lists}
          onClick={() => setDialog({ mode: 'new', startAt: `${day}T09:00` })}
        >
          <Plus aria-hidden />
          New block
        </Button>
      </div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-medium">{longDay(day)}</h2>
        {hiddenCount > 0 && (
          <label className={cn('flex items-center gap-2 text-sm')}>
            <input
              type="checkbox"
              checked={showHidden}
              onChange={(event) => setShowHidden(event.target.checked)}
            />
            Show hidden blocks ({hiddenCount})
          </label>
        )}
      </div>
      <div className="calendar-layout">
        <NoFixedSchedule items={unfixed} onOpen={(block) => setDialog({ mode: 'edit', block })} />
        <div style={{ gridArea: 'hours' }} className="min-w-0">
          {dayQuery.isPending && <p className="text-muted-foreground">Loading…</p>}
          {dayQuery.isError && <p role="alert">{dayQuery.error.message}</p>}
          {dayQuery.isSuccess && (
            <DayGrid
              // Starts at the right time of day again for each day
              key={day}
              day={day}
              items={gridItems}
              nowMinutes={nowMinutes}
              onAdd={(startAt) => lists && setDialog({ mode: 'new', startAt })}
              onOpen={(block) => setDialog({ mode: 'edit', block })}
            />
          )}
        </div>
        <Unscheduled
          items={unscheduledItems}
          onOpen={(block) => setDialog({ mode: 'edit', block })}
        />
      </div>
      <BlockDialog
        state={dialog}
        lists={lists}
        defaultDuration={settings.defaultDurationMinutes}
        onClose={() => setDialog(null)}
      />
    </>
  )
}

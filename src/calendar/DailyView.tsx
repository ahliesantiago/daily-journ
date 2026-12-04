import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useState } from 'react'
import type { TemplateLists } from '@/blocks/useTemplateLists'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { blocks, type Block } from '@/data/blocks'
import { defaultSettings } from '@/data/settings'
import { useSettings } from '@/data/useSettings'
import { cn } from '@/lib/utils'
import { BlockDialog, type BlockDialogState } from './BlockDialog'
import { CompleteDialog } from './CompleteDialog'
import { addDays, longDay, toDay } from './dates'
import { DayGrid } from './DayGrid'
import { isHidden } from './look'
import { placementsOnDay, type Placement } from './occurrences'
import { ScopeDialog } from './ScopeDialog'
import { NoFixedSchedule, Unscheduled, type SideItem } from './SideSections'
import { useCompletion } from './useCompletion'
import { ApplyTemplate } from '@/schedules/ApplyTemplate'
import { useDayExtras } from './useDayExtras'
import { useDragging } from './useDragging'
import { useNow } from './useNow'
import { useUnscheduled } from './useUnscheduled'

/** What the Planning page adds to the day */
export interface Planning {
  /** Whether a block from the list waits to be placed */
  placing: boolean
  /** Puts the waiting block at a start (YYYY-MM-DDTHH:mm), or on the day without a time */
  onPlace: (startAt: string | null) => void
  /** Puts a block dropped from the list there */
  onDropBlock: (blockId: string, startAt: string | null) => void
}

export function DailyView({
  day,
  onDayChange,
  lists,
  planning,
}: {
  /** While planning, the list of blocks beside the day takes the place of Unscheduled */
  planning?: Planning
  day: string
  onDayChange: (day: string) => void
  lists: TemplateLists | undefined
}) {
  const settings = useSettings().data ?? defaultSettings
  const now = useNow()
  const [dialog, setDialog] = useState<BlockDialogState | null>(null)
  const [showHidden, setShowHidden] = useState(false)
  const extras = useDayExtras(day, day, lists, settings)
  const completion = useCompletion(settings.defaultDurationMinutes)

  const dayQuery = useQuery({
    queryKey: ['blocks', 'day', day],
    queryFn: () => blocks.listForDay(day),
  })
  const placements = (dayQuery.data ?? []).flatMap((block) =>
    placementsOnDay(block, day, settings.defaultDurationMinutes),
  )
  const dragging = useDragging(() => placements, extras.family.subBlocks)
  const unscheduled = useUnscheduled({
    settings,
    showHidden,
    look: extras.look,
    parentName: extras.parentName,
    progress: (block) => extras.progress(block, day),
  })

  const shown = (status: string | null) => showHidden || !isHidden(settings, status)
  const hiddenCount =
    placements.filter(({ status }) => isHidden(settings, status)).length +
    (planning ? 0 : unscheduled.hiddenCount)

  const gridItems = dragging
    .preview(new Map([[day, placements.filter(({ kind }) => kind === 'timed')]]))
    .get(day)!
    .filter(({ status }) => shown(status))
    .map((placement) => extras.gridItem(placement, day))
  const unfixed: SideItem[] = placements
    .filter(({ kind, status }) => kind === 'unfixed' && shown(status))
    .map((placement) => ({
      key: placement.key,
      block: placement.block,
      placement,
      className: extras.look(placement.block, placement.status),
      parentName: extras.parentName(placement.block),
      progress: extras.progress(placement.block, day),
      done: placement.status === 'completed',
      completable: true,
    }))

  const toggle = (block: Block, placement: Placement | undefined, done: boolean) =>
    void completion.toggle(block, placement, day, done)

  const sideActions = {
    onOpen: ({ block, placement }: SideItem) => setDialog({ mode: 'edit', block, placement }),
    onToggle: ({ block, placement, done }: SideItem) => toggle(block, placement, done),
  }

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
        <div className="ml-auto flex flex-wrap justify-end gap-2">
          <ApplyTemplate
            day={day}
            onDay={placements}
            lists={lists}
            defaultDuration={settings.defaultDurationMinutes}
          />
          <Button
            disabled={!lists}
            onClick={() => setDialog({ mode: 'new', startAt: `${day}T09:00` })}
          >
            <Plus aria-hidden />
            New block
          </Button>
        </div>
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
      {(dragging.error || completion.error) && (
        <p role="alert" className="mb-3 text-sm text-destructive">
          {dragging.error || completion.error}
        </p>
      )}
      <div className={planning ? 'flex flex-col gap-4' : 'calendar-layout'}>
        <NoFixedSchedule
          items={unfixed}
          target={
            planning && {
              placing: planning.placing,
              onPlace: () => planning.onPlace(null),
              onDropBlock: (id) => planning.onDropBlock(id, null),
            }
          }
          {...sideActions}
        />
        <div style={{ gridArea: 'hours' }} className="min-w-0">
          {dayQuery.isPending && <p className="text-muted-foreground">Loading…</p>}
          {dayQuery.isError && <p role="alert">{dayQuery.error.message}</p>}
          {dayQuery.isSuccess && (
            <DayGrid
              // Starts at the right time of day again for each day
              key={day}
              columns={[{ day, items: gridItems, nowMinutes }]}
              onAdd={(startAt) => {
                if (planning?.placing) planning.onPlace(startAt)
                else if (lists) setDialog({ mode: 'new', startAt })
              }}
              placing={planning?.placing}
              onDropBlock={planning?.onDropBlock}
              onOpen={(placement) => setDialog({ mode: 'edit', block: placement.block, placement })}
              onToggle={(placement) =>
                toggle(placement.block, placement, placement.status === 'completed')
              }
              onChange={dragging.drag}
              carriedBy={dragging.carriedBy}
              related={extras.related}
              isCollapsed={extras.isCollapsed}
              onCollapse={extras.onCollapse}
            />
          )}
        </div>
        {!planning && <Unscheduled items={unscheduled.items} {...sideActions} />}
      </div>
      <BlockDialog
        state={dialog}
        lists={lists}
        defaultDuration={settings.defaultDurationMinutes}
        day={day}
        onChange={setDialog}
      />
      <CompleteDialog {...completion.dialog} />
      <ScopeDialog {...dragging.dialog} />
    </>
  )
}

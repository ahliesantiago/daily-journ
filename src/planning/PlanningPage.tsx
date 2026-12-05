import { useQuery } from '@tanstack/react-query'
import { ListPlus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useTemplateLists } from '@/blocks/useTemplateLists'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { DailyView } from '@/calendar/DailyView'
import { isDay, toDay } from '@/calendar/dates'
import { useMediaQuery, wideScreen } from '@/calendar/useMediaQuery'
import { blocks, type Block } from '@/data/blocks'
import { defaultSettings } from '@/data/settings'
import { useSettings } from '@/data/useSettings'
import { Page } from '@/pages/Page'
import { planning } from '@/pages/pages'
import { AlreadyThereDialog } from './AlreadyThereDialog'
import { offers, periodOf, progressText, type Offer } from './plan'
import { PlanList } from './PlanList'
import { usePlacing } from './usePlacing'

/** A day, beside the blocks that can be put on it */
export function PlanningPage() {
  const [params, setParams] = useSearchParams()
  const date = params.get('date')
  const day = isDay(date) ? date : toDay(new Date())
  const wide = useMediaQuery(wideScreen)
  const settings = useSettings().data ?? defaultSettings
  const { ready: lists, error: listsError } = useTemplateLists()
  const placing = usePlacing(settings.defaultDurationMinutes)
  const [waiting, setWaiting] = useState<string | null>(null)
  const [ticked, setTicked] = useState<string[]>([])
  const [sheet, setSheet] = useState(false)

  // The names of the default types can't change, so this finds the Habits type reliably
  const habits = lists?.types.find((type) => type.is_default && type.name === 'Habits')?.id
  const plannable = useQuery({
    queryKey: ['blocks', 'plannable', habits],
    queryFn: () => blocks.listPlannable(habits),
    enabled: lists !== undefined,
  })
  const onDay = useQuery({
    queryKey: ['blocks', 'day', day],
    queryFn: () => blocks.listForDay(day),
  })
  // Covers the week and the month, whichever a block counts by
  const week = periodOf({ period: 'week' } as Block, day, settings.weekStartsOn)
  const month = periodOf({ period: 'month' } as Block, day, settings.weekStartsOn)
  const first = week.first < month.first ? week.first : month.first
  const last = week.last > month.last ? week.last : month.last
  const added = useQuery({
    queryKey: ['blocks', 'added', first, last],
    queryFn: () => blocks.listAdded(first, last),
  })

  const available = offers(
    plannable.data ?? [],
    onDay.data ?? [],
    day,
    habits,
    settings.defaultDurationMinutes,
  )
  const picked = available.find((offer) => offer.block.id === waiting)

  useEffect(() => {
    if (!waiting) return
    const cancel = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setWaiting(null)
    }
    window.addEventListener('keydown', cancel)
    return () => window.removeEventListener('keydown', cancel)
  }, [waiting])

  function put(chosen: Offer[], startAt: string | null, usual = false) {
    setWaiting(null)
    const time = startAt ? startAt.slice(11, 16) : null
    if (chosen.length) placing.place(chosen, { day, time, ...(usual ? { usual } : {}) })
  }

  const list = (
    <PlanList
      offers={available}
      lists={lists}
      progress={(block) => progressText(block, added.data ?? [], day, settings.weekStartsOn)}
      draggable={wide}
      placingId={waiting ?? undefined}
      ticked={ticked}
      onTick={(id) =>
        setTicked(ticked.includes(id) ? ticked.filter((item) => item !== id) : [...ticked, id])
      }
      onPick={(offer) => {
        setWaiting(waiting === offer.block.id ? null : offer.block.id)
        setSheet(false)
      }}
      onAddTicked={() => {
        put(
          available.filter((offer) => ticked.includes(offer.block.id)),
          null,
          true,
        )
        setTicked([])
        setSheet(false)
      }}
    />
  )

  return (
    <Page page={planning} compact>
      {listsError && <p role="alert">{listsError.message}</p>}
      {plannable.isError && <p role="alert">{plannable.error.message}</p>}
      {placing.error && (
        <p role="alert" className="mb-3 text-sm text-destructive">
          {placing.error}
        </p>
      )}
      {picked && (
        <div
          role="status"
          aria-label="Placing"
          className="sticky top-2 z-30 mb-3 flex items-center justify-between gap-3 rounded-md border bg-highlight px-3 py-2 text-sm text-highlight-foreground"
        >
          <span>
            {wide ? 'Click' : 'Tap'} a time to place “{picked.block.title}”, or use No Fixed
            Schedule.
          </span>
          <Button variant="outline" size="sm" onClick={() => setWaiting(null)}>
            Cancel
          </Button>
        </div>
      )}
      <div className="md:grid md:h-[calc(100dvh-3rem)] md:grid-cols-[18rem_minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)] md:gap-4">
        {wide && (
          <section
            aria-label="Blocks to plan"
            className="flex max-h-full min-h-0 flex-col self-start rounded-xl border bg-card p-3"
          >
            {list}
          </section>
        )}
        <div className="min-w-0 md:flex md:min-h-0 md:flex-col">
          <DailyView
            day={day}
            onDayChange={(next) => setParams({ date: next }, { replace: true })}
            lists={lists}
            planning={{
              placing: picked !== undefined,
              onPlace: (startAt) => picked && put([picked], startAt),
              onDropBlock: (id, startAt) =>
                put(
                  available.filter((offer) => offer.block.id === id),
                  startAt,
                ),
            }}
          />
        </div>
      </div>
      {!wide && (
        <>
          <Button
            className="fixed right-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-30 shadow-lg"
            onClick={() => setSheet(true)}
          >
            <ListPlus aria-hidden />
            Blocks ({available.length})
          </Button>
          <Dialog open={sheet} onOpenChange={setSheet}>
            {sheet && (
              <DialogContent
                title="Blocks to plan"
                description="Tick blocks to add them to the day, or tap one to place it"
                className="top-auto max-h-[75dvh] rounded-t-2xl border-t"
              >
                {list}
              </DialogContent>
            )}
          </Dialog>
        </>
      )}
      <AlreadyThereDialog {...placing.dialog} />
    </Page>
  )
}

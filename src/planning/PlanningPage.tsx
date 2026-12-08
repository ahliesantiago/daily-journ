import { ListPlus } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { useTemplateLists } from '@/blocks/useTemplateLists'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { DailyView } from '@/calendar/DailyView'
import { isDay, toDay } from '@/calendar/dates'
import { useMediaQuery, wideScreen } from '@/calendar/useMediaQuery'
import { Page } from '@/pages/Page'
import { planning } from '@/pages/pages'
import { AlreadyThereDialog } from './AlreadyThereDialog'
import { PlanList } from './PlanList'
import { usePlanner } from './usePlanner'

/** A day, beside the blocks that can be put on it */
export function PlanningPage() {
  const [params, setParams] = useSearchParams()
  const date = params.get('date')
  const day = isDay(date) ? date : toDay(new Date())
  const wide = useMediaQuery(wideScreen)
  const { ready: lists, error: listsError } = useTemplateLists()
  const planner = usePlanner(day, lists)
  const { available, picked, placing } = planner
  const [sheet, setSheet] = useState(false)

  const list = (
    <PlanList
      offers={available}
      lists={lists}
      progress={planner.progress}
      draggable={wide}
      placingId={planner.waiting ?? undefined}
      ticked={planner.ticked}
      onTick={planner.tick}
      onPick={(offer) => {
        planner.pick(offer)
        setSheet(false)
      }}
      onAddTicked={() => {
        planner.addTicked()
        setSheet(false)
      }}
    />
  )

  return (
    <Page page={planning} compact>
      {listsError && <p role="alert">{listsError.message}</p>}
      {planner.error && <p role="alert">{planner.error}</p>}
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
          <Button variant="outline" size="sm" onClick={planner.cancel}>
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
            planning={planner.planning}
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

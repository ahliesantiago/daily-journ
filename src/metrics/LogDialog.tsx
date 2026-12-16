import { longDay } from '@/calendar/dates'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import type { Metric } from '@/data/templates'
import { DayLog } from './DayLog'

/** A small window to fill in, change or clear one metric's value for one day */
export function LogDialog({
  chosen,
  onClose,
}: {
  chosen: { metric: Metric; day: string } | null
  onClose: () => void
}) {
  return (
    <Dialog open={chosen !== null} onOpenChange={(open) => !open && onClose()}>
      {chosen && (
        <DialogContent
          title={longDay(chosen.day)}
          description={`Log ${chosen.metric.name} for this day`}
          // A small window on phones too, rather than the whole screen
          className="max-md:inset-x-3 max-md:top-1/2 max-md:bottom-auto max-md:-translate-y-1/2 max-md:rounded-xl max-md:border max-md:pt-4"
        >
          <DayLog metric={chosen.metric} day={chosen.day} />
        </DialogContent>
      )}
    </Dialog>
  )
}

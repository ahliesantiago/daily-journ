import { ArrowLeft } from 'lucide-react'
import { useState } from 'react'
import { longDay } from '@/calendar/dates'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import type { Metric } from '@/data/templates'
import { DayLog } from './DayLog'
import { MonthCalendar } from './MonthCalendar'

/** One metric's month calendar. Choosing a day turns the window to that day, with a way back */
export function MonthDialog({
  metric,
  today,
  weekStartsOn,
  onClose,
}: {
  metric: Metric | null
  today: string
  weekStartsOn: 'monday' | 'sunday'
  onClose: () => void
}) {
  return (
    <Dialog open={metric !== null} onOpenChange={(open) => !open && onClose()}>
      {metric && (
        <DialogContent title={metric.name} description={`${metric.name}, month by month`}>
          {/* Starts at this month each time it opens */}
          <MonthPanel key={metric.id} metric={metric} today={today} weekStartsOn={weekStartsOn} />
        </DialogContent>
      )}
    </Dialog>
  )
}

function MonthPanel({
  metric,
  today,
  weekStartsOn,
}: {
  metric: Metric
  today: string
  weekStartsOn: 'monday' | 'sunday'
}) {
  const [month, setMonth] = useState(today.slice(0, 7))
  const [day, setDay] = useState<string | null>(null)

  if (day) {
    return (
      <div className="flex flex-col gap-3">
        <Button variant="ghost" size="sm" className="self-start" onClick={() => setDay(null)}>
          <ArrowLeft aria-hidden />
          Back to the month
        </Button>
        <h3 className="font-medium">{longDay(day)}</h3>
        <DayLog metric={metric} day={day} />
      </div>
    )
  }
  return (
    <MonthCalendar
      metric={metric}
      month={month}
      today={today}
      weekStartsOn={weekStartsOn}
      onMonth={setMonth}
      onPick={setDay}
    />
  )
}

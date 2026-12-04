import { useSearchParams } from 'react-router'
import { useTemplateLists } from '@/blocks/useTemplateLists'
import { Button } from '@/components/ui/button'
import { Page } from '@/pages/Page'
import { calendar } from '@/pages/pages'
import { isDay, toDay } from './dates'
import { AgendaView } from './AgendaView'
import { DailyView } from './DailyView'
import { MonthlyView } from './MonthlyView'
import { WeekView } from './WeekView'

const views = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'agenda', label: 'Agenda' },
] as const

type View = (typeof views)[number]['value']

export function CalendarPage() {
  const [params, setParams] = useSearchParams()
  const { ready: lists, error: listsError } = useTemplateLists()

  const requested = views.find((view) => view.value === params.get('view'))
  const view: View = requested?.value ?? 'daily'
  const date = params.get('date')
  const day = isDay(date) ? date : toDay(new Date())

  /** Keeps the view and day in the address, so a reload or the back button keeps them */
  function update(changes: Record<string, string>) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        for (const [key, value] of Object.entries(changes)) next.set(key, value)
        return next
      },
      { replace: true },
    )
  }

  return (
    <Page page={calendar}>
      <div role="group" aria-label="View" className="mb-4 flex flex-wrap gap-2">
        {views.map(({ value, label }) => (
          <Button
            key={value}
            variant={view === value ? 'default' : 'outline'}
            aria-pressed={view === value}
            onClick={() => update({ view: value })}
          >
            {label}
          </Button>
        ))}
      </div>
      {listsError && <p role="alert">{listsError.message}</p>}
      {view === 'daily' && (
        <DailyView day={day} onDayChange={(next) => update({ date: next })} lists={lists} />
      )}
      {view === 'monthly' && (
        <MonthlyView
          day={day}
          onDayChange={(next) => update({ date: next })}
          onOpenDay={(next) => update({ view: 'daily', date: next })}
          lists={lists}
        />
      )}
      {view === 'agenda' && (
        <AgendaView
          // Starts at 30 days again from a new date
          key={day}
          day={day}
          onDayChange={(next) => update({ date: next })}
          lists={lists}
        />
      )}
      {view === 'weekly' && (
        <WeekView
          day={day}
          onDayChange={(next) => update({ date: next })}
          onOpenDay={(next) => update({ view: 'daily', date: next })}
          lists={lists}
        />
      )}
    </Page>
  )
}

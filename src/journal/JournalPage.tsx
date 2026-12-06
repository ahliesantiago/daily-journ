import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { addDays, addMonths, isDay, longDay, toDay } from '@/calendar/dates'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Page } from '@/pages/Page'
import { journal } from '@/pages/pages'
import { CalendarView } from './CalendarView'
import { DayView } from './DayView'
import { ListView } from './ListView'

const views = [
  { value: 'day', label: 'Day' },
  { value: 'list', label: 'List' },
  { value: 'calendar', label: 'Calendar' },
] as const

type View = (typeof views)[number]['value']

export function JournalPage() {
  const [params, setParams] = useSearchParams()
  const today = toDay(new Date())
  const asked = params.get('date')
  const day = isDay(asked) ? asked : today
  const view: View = views.find((item) => item.value === params.get('view'))?.value ?? 'day'
  const show = (next: { view?: View; date?: string }) =>
    setParams({ view: next.view ?? view, date: next.date ?? day }, { replace: true })
  const open = (date: string) => show({ view: 'day', date })
  const monthly = view === 'calendar'
  const move = (by: number) => show({ date: monthly ? addMonths(day, by) : addDays(day, by) })
  const unit = monthly ? 'month' : 'day'

  return (
    <Page page={journal}>
      <div className="flex max-w-5xl flex-col gap-3">
        <div className="flex flex-wrap items-center gap-1.5 md:gap-2">
          <div role="group" aria-label="View" className="flex gap-1.5 max-md:basis-full">
            {views.map(({ value, label }) => (
              <Button
                key={value}
                size="sm"
                variant={view === value ? 'default' : 'outline'}
                aria-pressed={view === value}
                className="max-md:flex-1"
                onClick={() => show({ view: value })}
              >
                {label}
              </Button>
            ))}
          </div>
          {view !== 'list' && (
            <>
              <Button
                variant="outline"
                size="icon-sm"
                aria-label={`Previous ${unit}`}
                onClick={() => move(-1)}
              >
                <ChevronLeft aria-hidden />
              </Button>
              <Button
                variant="outline"
                size="icon-sm"
                aria-label={`Next ${unit}`}
                onClick={() => move(1)}
              >
                <ChevronRight aria-hidden />
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={day === today}
                onClick={() => show({ date: today })}
              >
                Today
              </Button>
              <Input
                type="date"
                aria-label="Journal date"
                value={day}
                onChange={(event) => event.target.value && show({ date: event.target.value })}
                className="h-8 w-auto min-w-0 max-md:flex-1"
              />
            </>
          )}
        </div>
        {view === 'day' && (
          <>
            <h2 className="font-medium">{longDay(day)}</h2>
            <DayView day={day} />
          </>
        )}
        {view === 'list' && <ListView onOpen={open} />}
        {view === 'calendar' && <CalendarView day={day} onOpen={open} />}
      </div>
    </Page>
  )
}

import { useCallback } from 'react'
import { useSearchParams } from 'react-router'
import { useTemplateLists } from '@/blocks/useTemplateLists'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { Page } from '@/pages/Page'
import { calendar } from '@/pages/pages'
import { addDays, addMonths, isDay, toDay } from './dates'
import { AgendaView } from './AgendaView'
import { DailyView } from './DailyView'
import { MonthlyView } from './MonthlyView'
import { useSwipe } from './useSwipe'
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

  const switcher = (
    <div role="group" aria-label="View" className="flex gap-1.5 max-md:basis-full md:gap-1">
      {views.map(({ value, label }) => (
        <Button
          key={value}
          size="sm"
          // On phones the four share one row
          className="min-w-0 flex-1 px-1 md:flex-none md:px-2.5"
          variant={view === value ? 'default' : 'outline'}
          aria-pressed={view === value}
          onClick={() => update({ view: value })}
        >
          {label}
        </Button>
      ))}
    </div>
  )
  const shared = { day, lists, switcher, onDayChange: (next: string) => update({ date: next }) }
  // A tapped reminder opens its block on the day
  const opening = params.get('block')
  const opened = useCallback(
    () =>
      setParams(
        (current) => {
          const next = new URLSearchParams(current)
          next.delete('block')
          return next
        },
        { replace: true },
      ),
    [setParams],
  )
  const onOpenDay = (next: string) => update({ view: 'daily', date: next })
  // The hourly views fill the window and scroll within it. The others scroll the page
  const hourly = view === 'daily' || view === 'weekly'
  // Swiping sideways moves by a day, week or month, like the arrows
  const swiper = useSwipe((direction) => {
    if (view === 'daily') update({ date: addDays(day, direction) })
    else if (view === 'weekly') update({ date: addDays(day, direction * 7) })
    else if (view === 'monthly') update({ date: addMonths(day, direction) })
  })

  return (
    <Page page={calendar} compact>
      <div ref={swiper} className={cn(hourly && 'md:flex md:h-[calc(100dvh-3rem)] md:flex-col')}>
        {listsError && <p role="alert">{listsError.message}</p>}
        {view === 'daily' && <DailyView {...shared} opening={opening} onOpened={opened} />}
        {view === 'weekly' && <WeekView {...shared} onOpenDay={onOpenDay} />}
        {view === 'monthly' && <MonthlyView {...shared} onOpenDay={onOpenDay} />}
        {/* Starts at 30 days again from a new date */}
        {view === 'agenda' && <AgendaView key={day} {...shared} />}
      </div>
    </Page>
  )
}

import { useQuery } from '@tanstack/react-query'
import { longDay, monthGrid, monthTitle, shortWeekday, toDay } from '@/calendar/dates'
import { journalEntries } from '@/data/journal'
import { defaultSettings } from '@/data/settings'
import { useSettings } from '@/data/useSettings'
import { cn } from '@/lib/utils'
import { noteColor } from './colors'

/** A month, with the days that have an entry circled in its color */
export function CalendarView({ day, onOpen }: { day: string; onOpen: (day: string) => void }) {
  const weekStartsOn = (useSettings().data ?? defaultSettings).weekStartsOn
  const days = monthGrid(day, weekStartsOn)
  const first = days[0]!
  const last = days.at(-1)!
  const query = useQuery({
    queryKey: ['journal_entries', 'between', first, last],
    queryFn: () => journalEntries.between(first, last),
  })
  const today = toDay(new Date())

  return (
    <div className="max-w-xl">
      <h2 className="mb-2 font-medium">{monthTitle(day)}</h2>
      {query.isError && <p role="alert">{query.error.message}</p>}
      <div className="rounded-xl border bg-card p-2">
        <div aria-hidden className="grid grid-cols-7 text-center text-xs text-muted-foreground">
          {days.slice(0, 7).map((date) => (
            <span key={date} className="py-1">
              {shortWeekday(date)}
            </span>
          ))}
        </div>
        <ul aria-label={monthTitle(day)} className="grid grid-cols-7 gap-y-1">
          {days.map((date) => {
            const entry = query.data?.find((item) => item.entry_date === date)
            return (
              <li key={date} className="flex justify-center">
                <button
                  type="button"
                  aria-label={`Open ${longDay(date)}${entry ? ', has an entry' : ''}`}
                  aria-current={date === today ? 'date' : undefined}
                  onClick={() => onOpen(date)}
                  className={cn(
                    'flex size-10 items-center justify-center rounded-full text-sm focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
                    entry ? cn(noteColor(entry.color).dot, 'font-semibold') : 'hover:bg-accent',
                    date === today && 'ring-2 ring-primary',
                    date.slice(0, 7) !== day.slice(0, 7) && 'opacity-45',
                  )}
                >
                  {Number(date.slice(8))}
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}

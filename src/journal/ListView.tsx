import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { useState } from 'react'
import { longDay } from '@/calendar/dates'
import { Button } from '@/components/ui/button'
import { journalEntries } from '@/data/journal'
import { cn } from '@/lib/utils'
import { Loaded } from '@/templates/Loaded'
import { noteColor } from './colors'

/** How many entries show at first, and are added each time */
const page = 20

/** Every entry, newest first, each on its note */
export function ListView({ onOpen }: { onOpen: (day: string) => void }) {
  const [count, setCount] = useState(page)
  // One more than shown, to know whether there are more
  const query = useQuery({
    queryKey: ['journal_entries', 'latest', count],
    queryFn: () => journalEntries.latest(count + 1),
    placeholderData: keepPreviousData,
  })

  return (
    <Loaded query={query}>
      {(found) =>
        found.length === 0 ? (
          <p className="text-muted-foreground">Nothing written yet.</p>
        ) : (
          <div className="flex flex-col items-start gap-3">
            <ul
              aria-label="Entries"
              className="grid w-full grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] items-start gap-3"
            >
              {found.slice(0, count).map((entry) => (
                <li key={entry.id}>
                  <button
                    type="button"
                    onClick={() => onOpen(entry.entry_date)}
                    className={cn(
                      'flex w-full flex-col gap-1 rounded-md p-3 text-left shadow-sm transition-shadow hover:shadow-md focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
                      noteColor(entry.color).note,
                    )}
                  >
                    <span className="text-xs text-foreground/70">{longDay(entry.entry_date)}</span>
                    {entry.title && <span className="font-semibold">{entry.title}</span>}
                    <span className="line-clamp-8 text-sm break-words whitespace-pre-line">
                      {entry.body}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {found.length > count && (
              <Button variant="outline" onClick={() => setCount(count + page)}>
                Show more
              </Button>
            )}
          </div>
        )
      }
    </Loaded>
  )
}

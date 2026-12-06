import { useQuery } from '@tanstack/react-query'
import { useTemplateLists } from '@/blocks/useTemplateLists'
import { journalEntries } from '@/data/journal'
import { HabitsList } from '@/habits/HabitsList'
import { EntryEditor } from './EntryEditor'
import { MetricsPanel } from './MetricsPanel'

/** A day in the journal: its entry, with its metrics and habits */
export function DayView({ day }: { day: string }) {
  const entry = useQuery({
    queryKey: ['journal_entries', 'day', day],
    queryFn: () => journalEntries.get(day),
  })
  const { ready: lists, error } = useTemplateLists()

  return (
    <div className="grid items-start gap-5 lg:grid-cols-2">
      <div className="min-w-0">
        {entry.isError && <p role="alert">{entry.error.message}</p>}
        {entry.isPending && <p className="text-muted-foreground">Loading…</p>}
        {entry.isSuccess && <EntryEditor key={day} day={day} entry={entry.data} />}
      </div>
      <div className="flex min-w-0 flex-col gap-5">
        <section aria-labelledby="journal-metrics">
          <h3 id="journal-metrics" className="mb-2 font-medium">
            Metrics
          </h3>
          <MetricsPanel day={day} />
        </section>
        <section aria-labelledby="journal-habits">
          <h3 id="journal-habits" className="mb-2 font-medium">
            Habits
          </h3>
          {error && <p role="alert">{error.message}</p>}
          {lists && <HabitsList lists={lists} day={day} />}
        </section>
      </div>
    </div>
  )
}

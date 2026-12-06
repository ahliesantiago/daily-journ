import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { journalEntries } from '@/data/journal'
import { EntryEditor } from '@/journal/EntryEditor'
import { journal } from '@/pages/pages'

/** Today's journal entry, written as in the Journal */
export function JournalPanel({ day }: { day: string }) {
  const entry = useQuery({
    queryKey: ['journal_entries', 'day', day],
    queryFn: () => journalEntries.get(day),
  })

  return (
    <section aria-label="Today’s journal" className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-medium">Journal</h2>
        <Link to={journal.path} className="text-sm text-primary hover:underline">
          Open journal
        </Link>
      </div>
      {entry.isError && <p role="alert">{entry.error.message}</p>}
      {entry.isPending && <p className="text-muted-foreground">Loading…</p>}
      {entry.isSuccess && <EntryEditor key={day} day={day} entry={entry.data} />}
    </section>
  )
}

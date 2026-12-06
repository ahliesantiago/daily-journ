import { longDay } from '@/calendar/dates'
import { notesFrom } from './series'
import type { Stats } from './useStats'

/** The notes left on metrics and ratings, newest first */
export function NotesTab({ stats }: { stats: Stats }) {
  const notes = notesFrom(
    stats.metrics,
    stats.entries,
    stats.blocks,
    stats.range.first,
    stats.range.last,
  )
  if (notes.length === 0) return <p className="text-muted-foreground">No notes in this range.</p>

  return (
    <ul aria-label="Notes" className="flex max-w-2xl flex-col gap-2">
      {notes.map((note, index) => (
        <li key={`${note.day}-${note.about}-${index}`} className="rounded-xl border bg-card p-3">
          <p className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
            <span className="font-medium">{note.about}</span>
            <span className="text-xs text-muted-foreground">
              {note.score && `${note.score} · `}
              {longDay(note.day)}
            </span>
          </p>
          <p className="mt-1 text-sm whitespace-pre-line">{note.text}</p>
        </li>
      ))}
    </ul>
  )
}

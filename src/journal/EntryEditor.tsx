import { Clock, Trash2 } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { longDay } from '@/calendar/dates'
import { Button } from '@/components/ui/button'
import { journalEntries, type EntryFields, type JournalEntry } from '@/data/journal'
import { cn } from '@/lib/utils'
import { useChange } from '@/templates/helpers'
import { noteColor, noteColors, type NoteColor } from './colors'
import { readDraft } from './drafts'
import { useAutosave } from './useAutosave'
import { withTime } from './withTime'

const fieldsOf = (entry: JournalEntry | null): EntryFields => ({
  title: entry?.title ?? '',
  body: entry?.body ?? '',
  color: entry?.color ?? 'yellow',
})

const messages = {
  idle: '',
  unsaved: 'Saving…',
  saved: 'Saved',
  failed: 'Not saved yet. It is kept on this device',
}

/** A day's journal entry, on its note. It saves itself while being written */
export function EntryEditor({ day, entry }: { day: string; entry: JournalEntry | null }) {
  const id = useId()
  const autosave = useAutosave(day)
  const remove = useChange('journal_entries', journalEntries.remove)
  const [fields, setFields] = useState(() => readDraft(day) ?? fieldsOf(entry))
  const [seen, setSeen] = useState(entry?.updated_at ?? '')
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState('')
  const text = useRef<HTMLTextAreaElement>(null)
  /** Where the cursor was last, once the text has been used */
  const cursor = useRef<number | null>(null)

  // Takes in changes from another device, unless something here is still to be saved
  const settled = autosave.state === 'idle' || autosave.state === 'saved'
  if (settled && (entry?.updated_at ?? '') !== seen) {
    setSeen(entry?.updated_at ?? '')
    setFields(fieldsOf(entry))
  }

  function edit(changes: Partial<EntryFields>) {
    const next = { ...fields, ...changes }
    setFields(next)
    autosave.change(next)
  }

  function addTime() {
    const next = withTime(fields.body, cursor.current ?? fields.body.length, new Date())
    edit({ body: next.text })
    cursor.current = next.cursor
    // After the new text is in place
    requestAnimationFrame(() => {
      text.current?.focus()
      text.current?.setSelectionRange(next.cursor, next.cursor)
    })
  }

  async function erase() {
    setError('')
    try {
      await autosave.discard()
      await remove(day)
      setFields(fieldsOf(null))
      cursor.current = null
      setConfirming(false)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong')
    }
  }

  const written = Boolean(entry || fields.title.trim() || fields.body.trim())

  return (
    <section
      aria-label="Journal entry"
      className={cn('flex flex-col gap-2 rounded-md p-3 shadow-sm', noteColor(fields.color).note)}
    >
      <label htmlFor={`${id}-title`} className="sr-only">
        Title (optional)
      </label>
      <input
        id={`${id}-title`}
        value={fields.title}
        maxLength={200}
        placeholder="Title (optional)"
        onChange={(event) => edit({ title: event.target.value })}
        onBlur={() => void autosave.flush()}
        className="rounded bg-transparent px-1 text-lg font-semibold outline-none placeholder:text-foreground/45 focus-visible:ring-[3px] focus-visible:ring-ring/50"
      />
      <label htmlFor={`${id}-body`} className="sr-only">
        Entry for {longDay(day)}
      </label>
      <textarea
        id={`${id}-body`}
        ref={text}
        rows={9}
        maxLength={20000}
        value={fields.body}
        placeholder="Write about your day…"
        onChange={(event) => {
          cursor.current = event.target.selectionStart
          edit({ body: event.target.value })
        }}
        onSelect={(event) => {
          cursor.current = event.currentTarget.selectionStart
        }}
        onBlur={() => void autosave.flush()}
        className="field-sizing-content min-h-40 w-full resize-y rounded bg-transparent px-1 text-base leading-relaxed outline-none placeholder:text-foreground/45 focus-visible:ring-[3px] focus-visible:ring-ring/50"
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" size="sm" variant="outline" onClick={addTime}>
          <Clock aria-hidden />
          Add time
        </Button>
        <div role="group" aria-label="Note color" className="flex gap-1">
          {(Object.keys(noteColors) as NoteColor[]).map((name) => (
            <button
              key={name}
              type="button"
              aria-label={noteColors[name].label}
              aria-pressed={fields.color === name}
              onClick={() => edit({ color: name })}
              className={cn(
                'size-6 rounded-full border border-black/10 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none dark:border-white/20',
                noteColors[name].dot,
                fields.color === name && 'ring-2 ring-primary',
              )}
            />
          ))}
        </div>
        {written && !confirming && (
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            aria-label="Delete entry"
            className="ml-auto"
            onClick={() => setConfirming(true)}
          >
            <Trash2 aria-hidden />
          </Button>
        )}
      </div>
      {confirming && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm">Delete this entry? It can't be undone.</span>
          <Button size="sm" variant="destructive" onClick={() => void erase()}>
            Confirm delete
          </Button>
          <Button size="sm" variant="outline" onClick={() => setConfirming(false)}>
            Keep it
          </Button>
        </div>
      )}
      <div className="flex min-h-5 items-center gap-2 text-xs">
        <span role="status" className="text-foreground/70">
          {messages[autosave.state]}
        </span>
        {autosave.state === 'failed' && (
          <Button size="xs" variant="outline" onClick={() => void autosave.flush()}>
            Try again
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </section>
  )
}

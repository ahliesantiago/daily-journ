import { useCallback, useEffect, useRef, useState } from 'react'
import { journalEntries, type EntryFields } from '@/data/journal'
import { useChange } from '@/templates/helpers'
import { clearDraft, readDraft, writeDraft } from './drafts'

/** How long after typing stops the entry is saved */
const pause = 1000

const empty = (fields: EntryFields) => !fields.title.trim() && !fields.body.trim()

export type SaveState = 'idle' | 'unsaved' | 'saved' | 'failed'

/** Saves a day's entry as it is written: after a pause, and on leaving */
export function useAutosave(day: string) {
  const save = useChange('journal_entries', (fields: EntryFields) =>
    // An entry with nothing written isn't kept
    empty(fields) ? journalEntries.remove(day) : journalEntries.save(day, fields),
  )
  const [state, setState] = useState<SaveState>(() => (readDraft(day) ? 'unsaved' : 'idle'))
  /** What is waiting to be saved */
  const waiting = useRef<EntryFields | null>(null)
  /** Saves run one after another, so an older one can't land last */
  const queue = useRef(Promise.resolve())
  const timer = useRef<number | undefined>(undefined)
  const saveRef = useRef(save)
  useEffect(() => {
    saveRef.current = save
  })

  const flush = useCallback(() => {
    window.clearTimeout(timer.current)
    queue.current = queue.current.then(async () => {
      const fields = waiting.current
      if (!fields) return
      waiting.current = null
      try {
        await saveRef.current(fields)
        // More may have been typed meanwhile
        if (!waiting.current) {
          clearDraft(day)
          setState('saved')
        }
      } catch {
        waiting.current ??= fields
        setState('failed')
      }
    })
    return queue.current
  }, [day])

  const change = useCallback(
    (fields: EntryFields) => {
      waiting.current = fields
      writeDraft(day, fields)
      setState('unsaved')
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => void flush(), pause)
    },
    [day, flush],
  )

  /** Forgets what is waiting, such as when the entry is deleted */
  const discard = useCallback(async () => {
    window.clearTimeout(timer.current)
    waiting.current = null
    await queue.current
    clearDraft(day)
    setState('idle')
  }, [day])

  useEffect(() => {
    // Writing left over from before is saved now
    const left = readDraft(day)
    if (left) {
      waiting.current = left
      void flush()
    }
    // A phone may close the app without warning once it leaves the screen
    const hidden = () => {
      if (document.visibilityState === 'hidden') void flush()
    }
    document.addEventListener('visibilitychange', hidden)
    return () => {
      document.removeEventListener('visibilitychange', hidden)
      void flush()
    }
  }, [day, flush])

  return { state, change, flush, discard }
}

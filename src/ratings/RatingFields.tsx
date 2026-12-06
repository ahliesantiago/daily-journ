import { useId, useState } from 'react'
import { Button } from '@/components/ui/button'
import type { RatingScale } from '@/data/templates'
import { cn } from '@/lib/utils'
import type { Rating } from './rating'

/** The steps of a scale to choose from, and a note */
export function RatingFields({
  scale,
  saved,
  cancelLabel,
  onSave,
  onCancel,
}: {
  scale: RatingScale
  saved: Rating | null
  cancelLabel: string
  onSave: (rating: Rating | null) => Promise<void>
  onCancel?: () => void
}) {
  const id = useId()
  const steps = scale.steps
  // A score from a scale of another length can't be shown on this one
  const fits = saved && saved.of === steps.length
  const [score, setScore] = useState(fits ? saved.score : 0)
  const [note, setNote] = useState(saved?.note ?? '')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  async function save(next: Rating | null) {
    setError('')
    setMessage('')
    try {
      await onSave(next)
      setMessage(next ? 'Saved' : 'Removed')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong')
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {saved && !fits && (
        <p className="text-sm text-muted-foreground">
          Rated {saved.score} of {saved.of} on an earlier scale.
        </p>
      )}
      <div role="group" aria-label={`Rating, ${scale.name}`} className="flex flex-wrap gap-1.5">
        {steps.map((step, index) => (
          <button
            key={index}
            type="button"
            aria-label={`${index + 1} of ${steps.length}: ${step}`}
            aria-pressed={score === index + 1}
            onClick={() => setScore(score === index + 1 ? 0 : index + 1)}
            className={cn(
              'flex h-11 min-w-11 items-center justify-center rounded-md border bg-card px-2 text-lg',
              'focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
              score === index + 1 && 'border-primary bg-primary/15 ring-2 ring-primary',
            )}
          >
            {step}
          </button>
        ))}
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={id} className="text-sm font-medium">
          Note (optional)
        </label>
        <textarea
          id={id}
          rows={2}
          maxLength={2000}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          className="w-full rounded-md border border-input bg-card px-3 py-2 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm"
        />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          disabled={!score}
          onClick={() => void save({ score, of: steps.length, note })}
        >
          Save rating
        </Button>
        {onCancel && (
          <Button type="button" size="sm" variant="outline" onClick={onCancel}>
            {cancelLabel}
          </Button>
        )}
        {saved && (
          <Button type="button" size="sm" variant="ghost" onClick={() => void save(null)}>
            Remove rating
          </Button>
        )}
        <span role="status" className="text-sm text-muted-foreground">
          {message}
        </span>
      </div>
      {!score && note.trim() && (
        <p className="text-sm text-muted-foreground">Choose a rating to save the note with it.</p>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}

import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'

/** Asks how much an instance of a habit adds to its goal, such as 0.5 L or 3 km */
export function AmountDialog({
  open,
  title,
  unit,
  suggested,
  onSave,
  onCancel,
}: {
  open: boolean
  title: string
  unit: string
  /** What is left to reach the goal, filled in to start with */
  suggested: number | null
  onSave: (amount: number) => void
  onCancel: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <DialogContent
        title="How much?"
        description={`The amount to add to ${title}`}
        className="inset-x-4 inset-y-auto top-1/2 -translate-y-1/2 rounded-xl border md:max-w-sm"
      >
        {/* Mounted afresh each time, so it starts from what is left */}
        {open && (
          <AmountForm
            title={title}
            unit={unit}
            suggested={suggested}
            onSave={onSave}
            onCancel={onCancel}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function AmountForm({
  title,
  unit,
  suggested,
  onSave,
  onCancel,
}: {
  title: string
  unit: string
  suggested: number | null
  onSave: (amount: number) => void
  onCancel: () => void
}) {
  const [typed, setTyped] = useState(suggested && suggested > 0 ? String(suggested) : '')
  const [error, setError] = useState('')

  function save(event: FormEvent) {
    event.preventDefault()
    const value = Number(typed)
    if (typed.trim() === '' || !(value > 0)) setError('Enter a number more than 0')
    else onSave(value)
  }

  return (
    <form noValidate onSubmit={save} className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">How much did this time of “{title}” add?</p>
      <label className="flex items-center gap-2">
        <Input
          type="number"
          inputMode="decimal"
          min={0}
          step="any"
          autoFocus
          aria-label={`Amount in ${unit}`}
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          className="w-28"
        />
        <span className="text-sm">{unit}</span>
      </label>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit">Add</Button>
      </div>
    </form>
  )
}

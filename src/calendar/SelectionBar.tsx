import { Archive, Check, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import type { Scope } from './changes'

/**
 * Takes the place of the controls while blocks are chosen: cancel, how many are chosen, save
 * for a move that waits, and the quick actions. Deleting asks first, and which repeats when
 * any of the chosen blocks repeat
 */
export function SelectionBar({
  count,
  canSave,
  repeats,
  canFuture,
  error,
  onCancel,
  onSave,
  onArchive,
  onDelete,
}: {
  count: number
  /** Whether a move waits to be saved */
  canSave: boolean
  /** Whether any chosen block repeats */
  repeats: boolean
  /** Whether "this and future" makes sense for every chosen repeat */
  canFuture: boolean
  error?: string
  onCancel: () => void
  onSave: () => void
  onArchive: () => void
  onDelete: (scope: Scope) => void
}) {
  const [confirming, setConfirming] = useState(false)
  const what = count === 1 ? 'this block' : `these ${count} blocks`

  return (
    <div role="toolbar" aria-label="Chosen blocks" className="mb-2 md:mb-3">
      <div className="flex items-center gap-1.5 rounded-lg border bg-card p-1.5 md:gap-2">
        <Button variant="ghost" size="icon-sm" aria-label="Cancel" onClick={onCancel}>
          <X aria-hidden />
        </Button>
        <span className="mr-auto text-sm font-medium" aria-live="polite">
          {count} chosen
        </span>
        <Button
          size="sm"
          aria-label="Save"
          disabled={!canSave}
          onClick={onSave}
          title="Save the move"
        >
          <Check aria-hidden />
          <span className="max-md:sr-only">Save</span>
        </Button>
        <Button variant="outline" size="sm" aria-label="Archive" onClick={onArchive}>
          <Archive aria-hidden />
          <span className="max-md:sr-only">Archive</span>
        </Button>
        <Button
          variant="outline"
          size="sm"
          aria-label="Delete"
          aria-expanded={confirming}
          onClick={() => setConfirming(!confirming)}
        >
          <Trash2 aria-hidden />
          <span className="max-md:sr-only">Delete</span>
        </Button>
      </div>
      {confirming && (
        <div
          role="group"
          aria-label="Delete which"
          className="mt-2 flex flex-wrap items-center gap-2 rounded-lg border bg-card p-2"
        >
          <span className="text-sm text-muted-foreground">
            {repeats ? `Some repeat. Delete ${what}:` : `Delete ${what}? It can't be undone.`}
          </span>
          {repeats ? (
            <>
              <Button variant="outline" size="sm" onClick={() => onDelete('one')}>
                This one
              </Button>
              {canFuture && (
                <Button variant="outline" size="sm" onClick={() => onDelete('future')}>
                  This and future
                </Button>
              )}
              <Button variant="destructive" size="sm" onClick={() => onDelete('all')}>
                All repeats
              </Button>
            </>
          ) : (
            <Button variant="destructive" size="sm" onClick={() => onDelete('all')}>
              Confirm delete
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={() => setConfirming(false)}>
            Keep
          </Button>
          <p className="w-full text-xs text-muted-foreground">
            Sub-blocks of deleted blocks are kept as ordinary blocks.
          </p>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}

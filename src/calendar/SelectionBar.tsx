import { Archive, ArchiveRestore, Check, Trash2, X } from 'lucide-react'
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
  hasSubBlocks = false,
  restores = false,
  note,
  error,
  onCancel,
  onSave,
  onArchive,
  onDelete,
}: {
  count: number
  /** Whether a move waits to be saved. Without `onSave`, there is no way to save one */
  canSave?: boolean
  /** Whether any chosen block has sub-blocks, so deleting asks whether they go too */
  hasSubBlocks?: boolean
  /** For archived blocks: the quick action brings them back instead of archiving */
  restores?: boolean
  /** Said when asking to delete */
  note?: string
  /** Whether any chosen block repeats */
  repeats: boolean
  /** Whether "this and future" makes sense for every chosen repeat */
  canFuture: boolean
  error?: string
  onCancel: () => void
  onSave?: () => void
  onArchive: () => void
  onDelete: (scope: Scope, withSubBlocks?: boolean) => void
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
        {onSave && (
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
        )}
        <Button
          variant="outline"
          size="sm"
          aria-label={restores ? 'Restore' : 'Archive'}
          onClick={onArchive}
        >
          {restores ? <ArchiveRestore aria-hidden /> : <Archive aria-hidden />}
          <span className="max-md:sr-only">{restores ? 'Restore' : 'Archive'}</span>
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
          ) : hasSubBlocks ? (
            <>
              <Button variant="destructive" size="sm" onClick={() => onDelete('all', false)}>
                Delete only {count === 1 ? 'this' : 'these'}
              </Button>
              <Button variant="outline" size="sm" onClick={() => onDelete('all', true)}>
                Delete with sub-blocks
              </Button>
            </>
          ) : (
            <Button variant="destructive" size="sm" onClick={() => onDelete('all', false)}>
              Confirm delete
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={() => setConfirming(false)}>
            Keep
          </Button>
          <p className="w-full text-xs text-muted-foreground">
            {note && `${note} `}
            {hasSubBlocks
              ? 'Deleting only these keeps their sub-blocks as ordinary blocks.'
              : 'Sub-blocks of deleted blocks are kept as ordinary blocks.'}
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

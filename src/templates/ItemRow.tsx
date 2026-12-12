import { Pencil, Trash2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { useLongPress } from '@/lib/useLongPress'
import { cn } from '@/lib/utils'

/**
 * One item in a list, with buttons to edit and delete it.
 * `onRemove` is left out for items that can't be deleted.
 */
export function ItemRow({
  label,
  children,
  extraActions,
  edit,
  onRemove,
  onRemoveAll,
  inPlaceOfRemove,
  picking,
}: {
  /**
   * Choosing items for quick actions. A hold or a shift-click starts it, then a tap chooses,
   * and the buttons of the row wait until it is over
   */
  picking?: { active: boolean; picked: boolean; toggle: () => void; begin: () => void }
  /** Names the item for screen readers */
  label: string
  children: ReactNode
  extraActions?: ReactNode
  edit: (close: () => void) => ReactNode
  onRemove?: () => Promise<unknown>
  /** Shown where the delete button would be, for an item that can't be deleted */
  inPlaceOfRemove?: ReactNode
  /** For an item with others inside: deletes them too. `onRemove` then keeps them */
  onRemoveAll?: () => Promise<unknown>
}) {
  const [mode, setMode] = useState<'view' | 'edit' | 'confirm'>('view')
  const [error, setError] = useState('')
  const hold = useLongPress(() => picking && !picking.active && picking.begin())

  async function remove(action = onRemove) {
    setError('')
    try {
      await action?.()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong')
    }
  }

  if (mode === 'edit') {
    return <li className="rounded-xl border bg-card p-4">{edit(() => setMode('view'))}</li>
  }

  if (picking?.active) {
    return (
      <li
        className={cn(
          'rounded-xl border bg-card',
          picking.picked && 'ring-2 ring-primary ring-offset-1 ring-offset-background',
        )}
      >
        <button
          type="button"
          aria-pressed={picking.picked}
          aria-label={label}
          {...hold.props}
          onClick={() => !hold.ignoreClick() && picking.toggle()}
          className="block w-full rounded-xl p-3 text-left select-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          {children}
        </button>
      </li>
    )
  }

  return (
    <li className="rounded-xl border bg-card p-3">
      <div className="flex items-center gap-3">
        <div
          className={cn('min-w-0 flex-1', picking && 'select-none')}
          {...(picking ? hold.props : {})}
          onClick={(event) => {
            if (picking && (event.shiftKey || event.metaKey || event.ctrlKey)) picking.begin()
          }}
        >
          {children}
        </div>
        {mode === 'view' ? (
          <div className="flex shrink-0 items-center gap-1">
            {extraActions}
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Edit ${label}`}
              onClick={() => setMode('edit')}
            >
              <Pencil aria-hidden />
            </Button>
            {onRemove && (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Delete ${label}`}
                onClick={() => setMode('confirm')}
              >
                <Trash2 aria-hidden />
              </Button>
            )}
            {!onRemove && inPlaceOfRemove}
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button variant="destructive" size="sm" onClick={() => remove()}>
              {onRemoveAll ? 'Delete only this' : 'Confirm delete'}
            </Button>
            {onRemoveAll && (
              <Button variant="outline" size="sm" onClick={() => remove(onRemoveAll)}>
                Delete with sub-blocks
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={() => setMode('view')}>
              Cancel
            </Button>
          </div>
        )}
      </div>
      {mode === 'confirm' && (
        <p className="mt-2 text-sm text-muted-foreground">Delete “{label}”? It can't be undone.</p>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      )}
    </li>
  )
}

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import type { Scope } from './changes'

/** Asks which instances of a repeating block a drag should change */
export function ScopeDialog({
  open,
  title,
  hourly,
  onChoose,
  onCancel,
}: {
  open: boolean
  title: string
  /** A block that repeats every few hours can't be split partway through a day */
  hourly: boolean
  onChoose: (scope: Scope) => void
  onCancel: () => void
}) {
  const choices: { scope: Scope; label: string }[] = [
    { scope: 'one', label: 'This one' },
    ...(hourly ? [] : [{ scope: 'future' as const, label: 'This and future' }]),
    { scope: 'all', label: 'All' },
  ]

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <DialogContent
        title="Change repeating block"
        description={`Choose which repeats of ${title} to change`}
        className="inset-x-4 inset-y-auto top-1/2 -translate-y-1/2 rounded-xl border md:max-w-sm"
      >
        <p className="mb-4 text-sm text-muted-foreground">“{title}” repeats. Change which?</p>
        <div className="flex flex-col gap-2">
          {choices.map(({ scope, label }) => (
            <Button key={scope} onClick={() => onChoose(scope)}>
              {label}
            </Button>
          ))}
          <Button variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

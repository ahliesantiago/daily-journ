import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import type { Scope } from './changes'
import type { Choices } from './shift'

const labels: Record<Scope, string> = { one: 'This one', future: 'This and future', all: 'All' }

/** Asks which instances of a repeating block a drag should change */
export function ScopeDialog({
  open,
  title,
  choices,
  question,
  onChoose,
  onCancel,
}: {
  open: boolean
  title: string
  /** What is asked, after the title. A drag asks which repeats to change */
  question?: string
  choices: Choices
  onChoose: (scope: Scope) => void
  onCancel: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <DialogContent
        title="Change repeating block"
        description={`Choose which repeats of ${title} to change`}
        className="inset-x-4 inset-y-auto top-1/2 -translate-y-1/2 rounded-xl border md:max-w-sm"
      >
        <p className="mb-4 text-sm text-muted-foreground">
          “{title}” repeats. {question ?? 'Change which?'}
        </p>
        <div className="flex flex-col gap-2">
          {choices.scopes.map((scope) => (
            <Button key={scope} onClick={() => onChoose(scope)}>
              {labels[scope]}
            </Button>
          ))}
          {choices.reason && <p className="text-sm text-muted-foreground">{choices.reason}</p>}
          <Button variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'

/** Asks whether completing a block also completes what is inside it */
export function CompleteDialog({
  open,
  title,
  onChoose,
  onCancel,
}: {
  open: boolean
  title: string
  onChoose: (withSubBlocks: boolean) => void
  onCancel: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <DialogContent
        title="Complete sub-blocks too?"
        description={`Choose what to complete with ${title}`}
        className="inset-x-4 inset-y-auto top-1/2 -translate-y-1/2 rounded-xl border md:max-w-sm"
      >
        <p className="mb-4 text-sm text-muted-foreground">“{title}” has unfinished sub-blocks.</p>
        <div className="flex flex-col gap-2">
          <Button onClick={() => onChoose(false)}>Only this</Button>
          <Button variant="outline" onClick={() => onChoose(true)}>
            This and its sub-blocks
          </Button>
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

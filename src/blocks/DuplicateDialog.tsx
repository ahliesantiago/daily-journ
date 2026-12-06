import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'

/** Asks whether the blocks inside a block are copied along with it */
export function DuplicateDialog({
  title,
  onChoose,
  onCancel,
}: {
  title: string
  onChoose: (withSubBlocks: boolean) => void
  onCancel: () => void
}) {
  return (
    <Dialog open onOpenChange={(open) => !open && onCancel()}>
      <DialogContent
        title="Duplicate block"
        description={`Choose whether to copy the sub-blocks of ${title}`}
        className="inset-x-4 inset-y-auto top-1/2 -translate-y-1/2 rounded-xl border md:max-w-sm"
      >
        <p className="mb-4 text-sm text-muted-foreground">
          “{title}” has sub-blocks. Copy them too?
        </p>
        <div className="flex flex-col gap-2">
          <Button onClick={() => onChoose(true)}>Yes, copy them</Button>
          <Button variant="outline" onClick={() => onChoose(false)}>
            No, only this block
          </Button>
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'

/** Asks what to do with a repeating block that is already on the day */
export function AlreadyThereDialog({
  open,
  titles,
  onMove,
  onAdd,
  onCancel,
}: {
  open: boolean
  titles: string[]
  /** Left out when the instance on the day can't be moved there */
  onMove?: () => void
  onAdd: () => void
  onCancel: () => void
}) {
  const names = titles.map((title) => `“${title}”`).join(', ')
  const several = titles.length > 1

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <DialogContent
        title="Already on this day"
        description={`Choose what to do with ${names}`}
        className="inset-x-4 inset-y-auto top-1/2 -translate-y-1/2 rounded-xl border md:max-w-sm"
      >
        <p className="mb-4 text-sm text-muted-foreground">
          {names} {several ? 'are' : 'is'} already on this day.
        </p>
        <div className="flex flex-col gap-2">
          {onMove && <Button onClick={onMove}>Move that one here</Button>}
          <Button variant={onMove ? 'outline' : 'default'} onClick={onAdd}>
            {several ? 'Add another of each' : 'Add another'}
          </Button>
          <Button variant="ghost" onClick={onCancel}>
            {several ? 'Skip them' : 'Cancel'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

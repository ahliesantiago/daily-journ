import { Dialog, DialogContent } from '@/components/ui/dialog'
import { useChange } from '@/templates/helpers'
import { closeRating, useAsked, type Asked } from './prompt'
import { RatingFields } from './RatingFields'
import { ratingOf, saveRating, scaleOf } from './rating'
import { useScales } from './useScales'

function Question({ block, slot }: Asked) {
  const scales = useScales()
  const save = useChange('blocks', saveRating)
  const scale = scales.data && scaleOf(block, scales.data)

  if (scales.isError) return <p role="alert">{scales.error.message}</p>
  if (!scale) return <p className="text-muted-foreground">Loading…</p>
  return (
    <>
      <p className="mb-3 text-sm text-muted-foreground">“{block.title}” is done.</p>
      <RatingFields
        scale={scale}
        saved={ratingOf(block, slot)}
        cancelLabel="Skip"
        onCancel={closeRating}
        onSave={async (rating) => {
          await save(block.id, slot, rating)
          closeRating()
        }}
      />
    </>
  )
}

export function RatingPrompt() {
  const asked = useAsked()
  if (!asked) return null

  return (
    <Dialog open onOpenChange={(open) => !open && closeRating()}>
      <DialogContent
        title="How did it go?"
        description={`Rate ${asked.block.title}`}
        className="inset-x-4 inset-y-auto top-1/2 max-h-[90dvh] -translate-y-1/2 rounded-xl border md:max-w-md"
      >
        <Question key={asked.block.id} {...asked} />
      </DialogContent>
    </Dialog>
  )
}

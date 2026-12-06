import { useState } from 'react'
import type { Block, Slot } from '@/data/blocks'
import { useChange } from '@/templates/helpers'
import { RatingFields } from './RatingFields'
import { ratingOf, saveRating, scaleOf } from './rating'
import { useScales } from './useScales'

/** In the dialog of a completed block: its rating, to add or change at any time */
export function BlockRating({ block, slot }: { block: Block; slot: Slot | null }) {
  const scales = useScales()
  const save = useChange('blocks', saveRating)
  // The dialog holds the block as it was opened, so what is saved here is remembered
  const [saved, setSaved] = useState(() => ratingOf(block, slot))
  const scale = scales.data && scaleOf(block, scales.data)

  if (!scale) return null
  return (
    <section aria-label="How it went" className="mb-5 border-b pb-4">
      <h3 className="mb-2 text-sm font-medium">How it went</h3>
      <RatingFields
        // Starts over once the rating is removed
        key={saved ? 'rated' : 'unrated'}
        scale={scale}
        saved={saved}
        cancelLabel=""
        onSave={async (rating) => {
          await save(block.id, slot, rating)
          setSaved(rating)
        }}
      />
    </section>
  )
}

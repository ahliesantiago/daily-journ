import { blocks, type Block, type Slot } from '@/data/blocks'
import type { RatingScale } from '@/data/templates'

/** A rating of a block, or of one day of a repeating one */
export interface Rating {
  score: number
  /** How many steps the scale had when it was given */
  of: number
  note: string
}

export function ratingOf(block: Block, slot: Slot | null): Rating | null {
  const saved = slot
    ? block.occurrences?.find(
        (row) =>
          row.occurs_on === slot.on &&
          row.occurs_at.startsWith(slot.at) &&
          // Days added by hand are told apart by seconds
          (slot.at.length > 5 || !row.added),
      )
    : block
  if (!saved?.rating || !saved.rating_of) return null
  return { score: saved.rating, of: saved.rating_of, note: saved.rating_note ?? '' }
}

/** Saves a rating, or takes it away with null */
export async function saveRating(blockId: string, slot: Slot | null, rating: Rating | null) {
  const changes = {
    rating: rating?.score ?? null,
    rating_of: rating?.of ?? null,
    rating_note: rating?.note.trim() ?? '',
  }
  if (slot) await blocks.saveOccurrence(blockId, { on: slot.on, at: slot.at }, changes)
  else await blocks.patch(blockId, changes)
}

/** The scale a block is rated on: its own choice, or else the default */
export const scaleOf = (block: Block, scales: RatingScale[]) =>
  scales.find((scale) => scale.id === block.rating_scale_id) ??
  scales.find((scale) => scale.is_default)

import type { TemplateLists } from '@/blocks/useTemplateLists'
import type { Block } from '@/data/blocks'
import { defaultSettings } from '@/data/settings'
import { useSettings } from '@/data/useSettings'
import { Counter } from './Counter'
import { amountFor, habitTypeOf, trackingOf } from './habit'
import { useProgress } from './useProgress'

/** The counter shown for a block that has one, when it is opened */
export function DialogProgress({
  block,
  day,
  lists,
}: {
  block: Block
  day: string
  lists: TemplateLists
}) {
  const { weekStartsOn } = useSettings().data ?? defaultSettings
  const habitType = habitTypeOf(lists.types)
  const progress = useProgress(day, day, weekStartsOn)
  const tracking = trackingOf(block, habitType)
  if (!tracking) return null

  return (
    <section aria-label="Progress" className="mb-5 border-b pb-4">
      <Counter
        block={block}
        day={day}
        tracking={tracking}
        amount={amountFor(block.id, progress.data ?? [], tracking.period, day, weekStartsOn)}
        habitType={habitType}
      />
    </section>
  )
}

import type { TemplateLists } from '@/blocks/useTemplateLists'
import type { Block } from '@/data/blocks'
import { defaultSettings } from '@/data/settings'
import { useSettings } from '@/data/useSettings'
import { Counter } from './Counter'
import { amountOf, describeAmount, habitTypeOf, trackingOf } from './habit'
import { countsRecords } from './records'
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
  const amount = amountOf(block, progress.data ?? [], tracking.period, day, weekStartsOn)

  // These count records, which Complete on each of them adds to
  if (countsRecords(block)) {
    return (
      <section aria-label="Progress" className="mb-5 border-b pb-4">
        <p className="text-sm">{describeAmount(amount, tracking)}</p>
      </section>
    )
  }

  return (
    <section aria-label="Progress" className="mb-5 border-b pb-4">
      <Counter block={block} day={day} tracking={tracking} amount={amount} habitType={habitType} />
    </section>
  )
}

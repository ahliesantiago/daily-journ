import { frequencies } from '@/data/templates'
import { NameListSection } from './NameListSection'

export function FrequenciesSection() {
  return (
    <NameListSection
      table="frequencies"
      api={frequencies}
      noun="frequency"
      intro="For blocks that repeat without a fixed schedule, such as “Occasionally”. A frequency that blocks use can't be deleted."
    />
  )
}

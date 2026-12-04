import { focusGroups } from '@/data/schedules'
import { NameListSection } from '@/templates/NameListSection'

export function FocusGroupsSection() {
  return (
    <NameListSection
      table="focus_groups"
      api={focusGroups}
      noun="focus or mood"
      intro="Used to group your schedules, such as “Creative” or “Rest”. Deleting one keeps its schedules, without a group."
    />
  )
}

import type { FocusGroup, ScheduleTemplate } from '@/data/schedules'

/** Templates under their focus or mood, in the order of the groups. Empty groups are left out */
export function byGroup(templates: ScheduleTemplate[], groups: FocusGroup[]) {
  const grouped = groups.map((group) => ({
    name: group.name,
    templates: templates.filter((template) => template.group_id === group.id),
  }))
  const loose = templates.filter(
    (template) => !groups.some((group) => group.id === template.group_id),
  )
  return [...grouped, { name: 'No group', templates: loose }].filter(
    (group) => group.templates.length > 0,
  )
}

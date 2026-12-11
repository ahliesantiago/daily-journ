import { addMinutes, split } from '@/blocks/datetime'
import type { BlockInput } from '@/blocks/schemas'
import type { TemplateLists } from '@/blocks/useTemplateLists'
import { placementsOnDay, type Placement } from '@/calendar/occurrences'
import type { Block } from '@/data/blocks'
import type { Entry } from '@/data/schedules'
import { ownLength } from '@/planning/plan'

/** Turning a schedule template into blocks on a day */

const minutes = (time: string) => {
  const [hours, rest] = time.split(':').map(Number)
  return hours! * 60 + rest!
}

/** Timed entries by their time, then the ones without, each in the order they were added */
export const inOrder = (entries: Entry[]) =>
  [...entries].sort(
    (a, b) =>
      (a.start_time ?? '99').localeCompare(b.start_time ?? '99') ||
      a.created_at.localeCompare(b.created_at),
  )

/** When the template starts: the earliest time among its entries, as HH:MM */
export const templateStart = (entries: Entry[]) =>
  inOrder(entries)
    .find((entry) => entry.start_time)
    ?.start_time?.slice(0, 5) ?? null

/** One entry as it would land */
export interface Row {
  entry: Entry
  title: string
  /** The entry's icon, or the icon of the block it adds to */
  icon: string | null
  /** YYYY-MM-DD. Later than the day applied to when shifted past midnight */
  date: string
  /** HH:MM, or null for "No Fixed Schedule" */
  time: string | null
  /** Minutes. Only counts with a time */
  length: number
  /** The titles of blocks on the day that it would overlap */
  overlaps: string[]
  /** Whether the block it adds is on the day already */
  already: boolean
}

export function preview({
  entries,
  day,
  startAt,
  linked,
  onDay,
  defaultDuration,
}: {
  entries: Entry[]
  day: string
  /** Where the template should start instead, as HH:MM. Everything shifts with it */
  startAt: string | null
  /** The existing blocks the entries add */
  linked: Block[]
  /** What is on the day */
  onDay: Placement[]
  defaultDuration: number
}): Row[] {
  const base = templateStart(entries)
  const shift = base && startAt ? minutes(startAt) - minutes(base) : 0

  return inOrder(entries).flatMap((entry): Row[] => {
    const block = linked.find((item) => item.id === entry.block_id)
    if (entry.block_id && !block) return []
    const length = entry.duration_minutes ?? (block ? ownLength(block) : null) ?? defaultDuration
    const start = entry.start_time
      ? split(addMinutes(`${day}T${entry.start_time.slice(0, 5)}`, shift))
      : null
    const date = start?.date ?? day

    const overlaps =
      start && date === day
        ? onDay
            .filter(
              (item) =>
                item.kind === 'timed' &&
                item.status !== 'cancelled' &&
                item.startMinutes < minutes(start.time) + length &&
                minutes(start.time) < item.endMinutes,
            )
            .map((item) => item.block.title)
        : []

    return [
      {
        entry,
        title: entry.title ?? block!.title,
        icon: block ? (block.icon ?? null) : (entry.icon ?? null),
        date,
        time: start?.time ?? null,
        length,
        overlaps: [...new Set(overlaps)],
        // A daily count's standing place doesn't make it planned
        already: block
          ? placementsOnDay(block, date, defaultDuration).some((item) => !item.everyDay)
          : false,
      },
    ]
  })
}

/** The habit a new entry means, when one of that name exists */
export function sameHabit(row: Row, habits: Block[]) {
  const name = row.title.trim().toLowerCase()
  return habits.find(
    (block) =>
      block.recurrence_kind !== 'none' &&
      !(block.repeat_until && block.repeat_until < row.date) &&
      block.title.trim().toLowerCase() === name,
  )
}

/** The block a new entry creates. A habit is one to use again, starting on the day */
export function blockFrom(
  { entry, title, icon, date, time, length }: Row,
  lists: TemplateLists,
  /** Where a block goes when its entry has no category left */
  defaultCategory: string | null = null,
): BlockInput {
  const type = lists.types.find((item) => item.id === entry.type_id)
  const end = time ? split(addMinutes(`${date}T${time}`, length)) : null
  // Tags and categories deleted since the entry was saved are left out
  const existing = (ids: string[], list: { id: string }[]) =>
    ids.filter((id) => list.some((item) => item.id === id))

  const habit = Boolean(type?.is_default && type.name === 'Habits')
  // Every block has a category
  const categoriesOf = (ids: string[]) =>
    ids.length > 0 || !defaultCategory ? ids : existing([defaultCategory], lists.categories)

  return {
    title,
    typeId: entry.type_id!,
    habitDirection: habit ? 'positive' : null,
    priorityId: entry.priority_id,
    startDate: date,
    endDate: end?.date ?? null,
    startTime: time,
    endTime: end?.time ?? null,
    description: entry.description,
    askRating: false,
    ratingScaleId: null,
    tagIds: existing(entry.tag_ids, lists.tags),
    categoryIds: categoriesOf(existing(entry.category_ids, lists.categories)),
    icon,
    goalIds: [],
    recurrence: habit ? { kind: 'general', frequencyId: null } : { kind: 'none' },
    repeatUntil: null,
    completion: { kind: 'simple' },
    reminder: { off: false, before: null, at: null },
  }
}

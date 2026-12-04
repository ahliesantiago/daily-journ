import type { BlockInput } from '@/blocks/schemas'
import { addDays } from '@/calendar/dates'
import type { Database } from './database.types'
import { buildRule } from '@/blocks/recurrence'
import { unwrap, unwrapList } from './query'
import { getSupabase } from './supabase'

type BlockRow = Database['public']['Tables']['blocks']['Row']

export type Occurrence = Database['public']['Tables']['occurrences']['Row']

export interface Block extends BlockRow {
  tag_ids: string[]
  category_ids: string[]
  /** For repeating blocks fetched for a day: the days around it that differ from the series */
  occurrences?: Occurrence[]
}

/** What can change about a block outside its form */
export type BlockChanges = Partial<
  Pick<BlockRow, 'status' | 'start_date' | 'end_date' | 'start_time' | 'end_time' | 'pane_position'>
>

/** Which instance of a repeating block: its day, and its time for hourly blocks */
export interface Slot {
  on: string
  at: string
}

export type OccurrenceChanges = Partial<
  Pick<Occurrence, 'status' | 'start_time' | 'duration_minutes' | 'pane_position'>
>

export interface SeriesChanges {
  time?: { start: string; end: string | null; endDays: number | null }
  pane?: number
}

/** How far back to look for days that were changed, for blocks lasting into the day shown */
const lookBack = 62

export type BlockFilter = 'latest' | 'unscheduled' | 'completed' | 'cancelled'

const db = () => getSupabase()

/** The most blocks listed at once */
const limit = 100

function recurrenceColumns({ recurrence, repeatUntil }: BlockInput) {
  return {
    recurrence_kind: recurrence.kind,
    recurrence_rule:
      recurrence.kind === 'schedule'
        ? buildRule({
            every: recurrence.every,
            unit: recurrence.unit,
            weekdays: recurrence.weekdays,
            monthDay: recurrence.monthDay,
          })
        : null,
    times_per_period: recurrence.kind === 'per_period' ? recurrence.times : null,
    period: recurrence.kind === 'per_period' ? recurrence.period : null,
    frequency_id: recurrence.kind === 'general' ? recurrence.frequencyId : null,
    repeat_until: recurrence.kind === 'none' ? null : repeatUntil,
  }
}

function columns(values: BlockInput) {
  return {
    ...recurrenceColumns(values),
    completion_kind: values.completion.kind,
    goal_amount: values.completion.kind === 'goal' ? values.completion.amount : null,
    goal_unit: values.completion.kind === 'goal' ? values.completion.unit : null,
    title: values.title,
    type_id: values.typeId,
    description: values.description,
    priority_id: values.priorityId,
    habit_direction: values.habitDirection,
    start_date: values.startDate,
    end_date: values.endDate,
    start_time: values.startTime,
    end_time: values.endTime,
    // Times are local to where the block was planned
    time_zone: values.startTime ? Intl.DateTimeFormat().resolvedOptions().timeZone : null,
  }
}

/** Saves a block's tags and categories. Replaces any it had before */
async function saveLinks(id: string, { tagIds, categoryIds }: BlockInput) {
  unwrap(await db().from('block_tags').delete().eq('block_id', id))
  unwrap(await db().from('block_categories').delete().eq('block_id', id))
  if (tagIds.length) {
    unwrap(
      await db()
        .from('block_tags')
        .insert(tagIds.map((tag_id) => ({ block_id: id, tag_id }))),
    )
  }
  if (categoryIds.length) {
    unwrap(
      await db()
        .from('block_categories')
        .insert(categoryIds.map((category_id) => ({ block_id: id, category_id }))),
    )
  }
}

const withLinks = '*, block_tags(tag_id), block_categories(category_id)'

function toBlock({
  block_tags,
  block_categories,
  ...block
}: BlockRow & { block_tags: { tag_id: string }[]; block_categories: { category_id: string }[] }) {
  return {
    ...block,
    tag_ids: block_tags.map((link) => link.tag_id),
    category_ids: block_categories.map((link) => link.category_id),
  }
}

export const blocks = {
  /**
   * The blocks that can appear on a day: one-time blocks whose dates include it, and blocks
   * that repeat on a schedule from before it. The calendar then works out which fall on it
   */
  listForDay: async (day: string): Promise<Block[]> => {
    const from = () => db().from('blocks').select(withLinks)
    const [spanning, single, repeating] = await Promise.all([
      from().eq('recurrence_kind', 'none').lte('start_date', day).gte('end_date', day),
      from().eq('recurrence_kind', 'none').eq('start_date', day).is('end_date', null),
      db()
        .from('blocks')
        .select(`${withLinks}, occurrences(*)`)
        .eq('recurrence_kind', 'schedule')
        .lte('start_date', day)
        .or(`repeat_until.is.null,repeat_until.gte.${day}`)
        // Limits the changed days that come along, not the blocks
        .gte('occurrences.occurs_on', addDays(day, -lookBack))
        .lte('occurrences.occurs_on', day),
    ])
    const found = new Map<string, Block>()
    for (const result of [spanning, single, repeating]) {
      for (const row of unwrapList(result)) found.set(row.id, toBlock(row))
    }
    return [...found.values()]
  },
  /** Newest first. Unscheduled blocks are the ones without a date */
  list: async (filter: BlockFilter): Promise<Block[]> => {
    let query = db()
      .from('blocks')
      .select(withLinks)
      .order('created_at', { ascending: false })
      .limit(limit)
    if (filter === 'unscheduled') query = query.is('start_date', null)
    if (filter === 'completed' || filter === 'cancelled') query = query.eq('status', filter)

    return unwrapList(await query).map(toBlock)
  },
  create: async (values: BlockInput) => {
    const created = unwrap(await db().from('blocks').insert(columns(values)).select('id').single())
    if (!created) throw new Error('The block was not saved')
    await saveLinks(created.id, values)
  },
  update: async (id: string, values: BlockInput) => {
    unwrap(await db().from('blocks').update(columns(values)).eq('id', id))
    await saveLinks(id, values)
  },
  remove: async (id: string) => unwrap(await db().from('blocks').delete().eq('id', id)),
  /** Changes some of a block, such as its status */
  patch: async (id: string, changes: BlockChanges) =>
    unwrap(await db().from('blocks').update(changes).eq('id', id)),
  /** Changes one instance of a repeating block */
  saveOccurrence: async (blockId: string, { on, at }: Slot, changes: OccurrenceChanges) =>
    unwrap(
      await db()
        .from('occurrences')
        .upsert(
          { block_id: blockId, occurs_on: on, occurs_at: at, ...changes },
          { onConflict: 'block_id,occurs_on,occurs_at' },
        ),
    ),
  /** Changes a repeating block's time or position, from a day on, or all of it without one */
  changeSeries: async (id: string, fromDay: string | null, { time, pane }: SeriesChanges) =>
    unwrap(
      await db().rpc('change_series', {
        target: id,
        from_day: fromDay ?? undefined,
        change_time: Boolean(time),
        new_start: time?.start,
        new_end: time?.end ?? undefined,
        new_end_days: time?.endDays ?? undefined,
        change_pane: pane !== undefined,
        new_pane: pane,
      }),
    ),
}

import type { BlockInput } from '@/blocks/schemas'
import type { Database } from './database.types'
import { buildRule } from '@/blocks/recurrence'
import { unwrap, unwrapList } from './query'
import { getSupabase } from './supabase'

type BlockRow = Database['public']['Tables']['blocks']['Row']

export interface Block extends BlockRow {
  tag_ids: string[]
  category_ids: string[]
}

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
      from()
        .eq('recurrence_kind', 'schedule')
        .lte('start_date', day)
        .or(`repeat_until.is.null,repeat_until.gte.${day}`),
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
}

import type { BlockInput } from '@/blocks/schemas'
import { addDays, toDay } from '@/calendar/dates'
import { blockStatus } from '@/calendar/events'
import type { SeriesShift } from '@/calendar/shift'
import type { Database } from './database.types'
import { buildRule } from '@/blocks/recurrence'
import { reminderColumns } from '@/blocks/reminder'
import { unwrap, unwrapList } from './query'
import { getSupabase } from './supabase'

type BlockRow = Database['public']['Tables']['blocks']['Row']

export type Occurrence = Database['public']['Tables']['occurrences']['Row']

/** What one day of a repeating block has in place of the series' own */
export type DayOverrides = Partial<
  Pick<
    BlockRow,
    | 'title'
    | 'type_id'
    | 'description'
    | 'priority_id'
    | 'habit_direction'
    | 'completion_kind'
    | 'goal_amount'
    | 'goal_unit'
    | 'ask_rating'
    | 'rating_scale_id'
    | 'icon'
  >
> & {
  tag_ids?: string[]
  category_ids?: string[]
  auto_completes?: boolean
  /** The day has no time, though the series has */
  no_time?: boolean
  /** For a day without a time: the days from its first to its last */
  days?: number
}

export interface Block extends BlockRow {
  tag_ids: string[]
  category_ids: string[]
  /** The Goals & Projects items it works toward. The same on every day of a series */
  goal_ids?: string[]
  /** Whether its type completes by itself once the schedule has passed, instead of by hand */
  auto_completes?: boolean
  /** For repeating blocks fetched for a day: the days around it that differ from the series */
  occurrences?: Occurrence[]
}

/** What can change about a block outside its form */
export type BlockChanges = Partial<
  Pick<
    BlockRow,
    | 'status'
    | 'start_date'
    | 'end_date'
    | 'start_time'
    | 'end_time'
    | 'pane_position'
    | 'parent_id'
    | 'time_zone'
    | 'parent_rule'
    | 'parent_day'
    | 'follows_parent'
    | 'recurrence_kind'
    | 'recurrence_rule'
    | 'times_per_period'
    | 'period'
    | 'frequency_id'
    | 'repeat_until'
    | 'priority_id'
    | 'type_id'
    | 'habit_direction'
    | 'rating'
    | 'rating_of'
    | 'rating_note'
    | 'reminder_off'
    | 'remind_before'
    | 'remind_at'
  >
>

/** Which instance of a repeating block: its day, and its time for hourly blocks */
export interface Slot {
  on: string
  at: string
}

export type OccurrenceChanges = Partial<
  Pick<
    Occurrence,
    | 'status'
    | 'start_time'
    | 'duration_minutes'
    | 'pane_position'
    | 'moved_to'
    | 'overrides'
    | 'rating'
    | 'rating_of'
    | 'rating_note'
  >
>

export interface SeriesChanges {
  time?: { start: string; end: string | null; endDays: number | null }
  pane?: number
}

/** How far back to look for days that were changed, for blocks lasting into the day shown */
const lookBack = 62

/** Enough about any block to name it and to see where it sits among others */
export type BlockEntry = Pick<
  BlockRow,
  'id' | 'title' | 'icon' | 'type_id' | 'parent_id' | 'recurrence_kind' | 'status' | 'replaced_by'
>

/** Two related blocks */
export type Relation = Pick<
  Database['public']['Tables']['block_relations']['Row'],
  'block_a' | 'block_b'
>

/** The most blocks read when looking up families */
const familyLimit = 1000

/**
 * The saved days to read with repeating blocks, for what shows between two days: the ones
 * around it, up to the end of the month after so a week or month can be counted whole, and
 * any that were moved into it
 */
const savedDays = (first: string, last: string) =>
  `and(occurs_on.gte.${addDays(first, -lookBack)},occurs_on.lte.${addDays(last, 31)}),` +
  `and(moved_to.gte.${first},moved_to.lte.${last})`

/** Blocks with the saved days that matter between two days */
const withDays = (first: string, last: string, archived = false) => {
  const query = db()
    .from('blocks')
    .select(`${withLinks}, occurrences(*)`)
    // Limits the saved days that come along, not the blocks
    .or(savedDays(first, last), { referencedTable: 'occurrences' })
  // Archived blocks stay out unless asked for
  return archived ? query : query.is('archived_at', null)
}

/** The amount recorded for a block on a day */
export type Progress = Pick<
  Database['public']['Tables']['block_progress']['Row'],
  'block_id' | 'logged_on' | 'amount'
>

export type BlockFilter =
  'latest' | 'unscheduled' | 'repeating' | 'completed' | 'cancelled' | 'archived'

/** Which repeating blocks the Repeating filter shows, by whether their repeats have ended */
export type RepeatState = 'active' | 'ended' | 'all'

/**
 * The orders a list of blocks can come in. How often a block repeats isn't saved, so that
 * order is worked out once they are loaded
 */
export type BlockSort = 'newest' | 'oldest' | 'changed' | 'title' | 'title_desc' | 'date' | 'often'

/** The columns a list is ordered by, with the newest first where they are the same */
const sortColumns: Record<BlockSort, { column: string; ascending: boolean }[]> = {
  newest: [{ column: 'created_at', ascending: false }],
  oldest: [{ column: 'created_at', ascending: true }],
  changed: [{ column: 'updated_at', ascending: false }],
  title: [
    { column: 'title', ascending: true },
    { column: 'created_at', ascending: false },
  ],
  title_desc: [
    { column: 'title', ascending: false },
    { column: 'created_at', ascending: false },
  ],
  date: [
    { column: 'start_date', ascending: true },
    { column: 'start_time', ascending: true },
    { column: 'created_at', ascending: false },
  ],
  often: [{ column: 'created_at', ascending: false }],
}

/** Narrows a list to blocks with some category, tag, type or priority */
export interface Narrowing {
  categoryId?: string
  tagId?: string
  typeId?: string
  /** `none` also takes blocks with no priority, which count as the None priority */
  priority?: { id: string; none: boolean }
}

/** Joins that are only there to filter by a category or a tag. They leave the block's own lists whole */
function narrowSelect(select: string, { categoryId, tagId }: Narrowing) {
  return [
    select,
    categoryId && 'in_category:block_categories!inner(category_id)',
    tagId && 'with_tag:block_tags!inner(tag_id)',
  ]
    .filter(Boolean)
    .join(', ')
}

function narrowed<Query extends NarrowableQuery>(
  query: Query,
  { categoryId, tagId, typeId, priority }: Narrowing,
): Query {
  let next = query
  if (categoryId) next = next.eq('in_category.category_id', categoryId)
  if (tagId) next = next.eq('with_tag.tag_id', tagId)
  if (typeId) next = next.eq('type_id', typeId)
  if (priority) {
    next = priority.none
      ? next.or(`priority_id.is.null,priority_id.eq.${priority.id}`)
      : next.eq('priority_id', priority.id)
  }
  return next
}

interface NarrowableQuery {
  eq: (column: string, value: string) => this
  or: (filters: string) => this
}

/** Drops the joins `narrowSelect` adds */
function withoutNarrowing(row: object) {
  const rest: Record<string, unknown> = { ...row }
  delete rest.in_category
  delete rest.with_tag
  return rest as unknown as Parameters<typeof toBlock>[0]
}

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
    counts_by: recurrence.kind === 'per_period' ? recurrence.countsBy : 'day',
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
    ask_rating: values.askRating,
    rating_scale_id: values.ratingScaleId,
    icon: values.icon,
    ...reminderColumns(values),
    start_date: values.startDate,
    end_date: values.endDate,
    start_time: values.startTime,
    end_time: values.endTime,
    // Times are local to where the block was planned
    time_zone: values.startTime ? Intl.DateTimeFormat().resolvedOptions().timeZone : null,
  }
}

/** Links a block to these Goals & Projects items and no others */
async function saveGoals(id: string, goalIds: string[]) {
  unwrap(await db().from('block_goals').delete().eq('block_id', id))
  if (goalIds.length) {
    unwrap(
      await db()
        .from('block_goals')
        .insert(goalIds.map((goal_id) => ({ block_id: id, goal_id }))),
    )
  }
}

/** Saves a block's tags, categories and items. Replaces any it had before */
async function saveLinks(id: string, { tagIds, categoryIds, goalIds }: BlockInput) {
  await saveGoals(id, goalIds)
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

const withLinks =
  '*, block_tags(tag_id), block_categories(category_id), block_goals(goal_id), type:types(auto_completes)'

function toBlock({
  block_tags,
  block_categories,
  block_goals,
  type,
  ...block
}: BlockRow & {
  block_tags: { tag_id: string }[]
  block_categories: { category_id: string }[]
  block_goals: { goal_id: string }[]
  type: { auto_completes: boolean } | null
}) {
  return {
    ...block,
    tag_ids: block_tags.map((link) => link.tag_id),
    category_ids: block_categories.map((link) => link.category_id),
    goal_ids: block_goals.map((link) => link.goal_id),
    // Whether its type completes by itself once the schedule has passed
    auto_completes: Boolean(type?.auto_completes),
  }
}

export const blocks = {
  /**
   * The blocks that can appear between two days: one-time blocks whose dates reach into them,
   * and blocks that repeat on a schedule or every day from before the end. The calendar works
   * out where each one falls
   */
  listForRange: async (first: string, last: string, archived = false): Promise<Block[]> => {
    const from = () => {
      const query = db().from('blocks').select(withLinks).eq('recurrence_kind', 'none')
      return archived ? query : query.is('archived_at', null)
    }
    const [spanning, single, repeating, elsewhere] = await Promise.all([
      from().lte('start_date', last).gte('end_date', first),
      from().is('end_date', null).gte('start_date', first).lte('start_date', last),
      withDays(first, last, archived)
        .or('recurrence_kind.eq.schedule,and(recurrence_kind.eq.per_period,period.eq.day)')
        .lte('start_date', last)
        .or(`repeat_until.is.null,repeat_until.gte.${first}`),
      // Days added or moved here can belong to blocks the others don't find
      db()
        .from('occurrences')
        .select('block_id')
        .or(
          `and(added.is.true,occurs_on.gte.${first},occurs_on.lte.${last}),` +
            `and(moved_to.gte.${first},moved_to.lte.${last})`,
        ),
    ])
    const found = new Map<string, Block>()
    for (const result of [spanning, single, repeating]) {
      for (const row of unwrapList(result)) found.set(row.id, toBlock(row))
    }
    const missing = [...new Set(unwrapList(elsewhere).map((row) => row.block_id))].filter(
      (id) => !found.has(id),
    )
    if (missing.length) {
      for (const row of unwrapList(await withDays(first, last, archived).in('id', missing))) {
        found.set(row.id, toBlock(row))
      }
    }
    return [...found.values()]
  },
  /**
   * Blocks that repeat without set days and are running on a day, with what is saved around
   * it: without a fixed schedule, or so many times a week or month. Undated ones too, along
   * with undated daily counts
   */
  listFloating: async (day: string): Promise<Block[]> =>
    unwrapList(
      await withDays(day, day)
        .or(
          'recurrence_kind.eq.general,and(recurrence_kind.eq.per_period,period.neq.day),' +
            'and(recurrence_kind.eq.per_period,start_date.is.null)',
        )
        .or(`start_date.is.null,start_date.lte.${day}`)
        .or(`repeat_until.is.null,repeat_until.gte.${day}`)
        .order('created_at', { ascending: false })
        .limit(limit),
    ).map(toBlock),
  /**
   * Every block that has a say in the statistics between two days: the ones listed for a
   * range, and repeating ones with no days of their own, such as a goal per week
   */
  listForStats: async (first: string, last: string): Promise<Block[]> => {
    const [ranged, repeating] = await Promise.all([
      // Archived blocks keep their past days in the statistics
      blocks.listForRange(first, last, true),
      withDays(first, last, true)
        .neq('recurrence_kind', 'none')
        .or(`start_date.is.null,start_date.lte.${last}`)
        .or(`repeat_until.is.null,repeat_until.gte.${first}`),
    ])
    const found = new Map(ranged.map((block) => [block.id, block]))
    for (const row of unwrapList(repeating)) if (!found.has(row.id)) found.set(row.id, toBlock(row))
    return [...found.values()]
  },
  /** The day the oldest block was made, for statistics over all time */
  earliest: async (): Promise<string | null> => {
    const [oldest] = unwrapList(
      await db().from('blocks').select('created_at').order('created_at').limit(1),
    )
    return oldest ? oldest.created_at.slice(0, 10) : null
  },
  /** The blocks that can appear on a day */
  listForDay: (day: string): Promise<Block[]> => blocks.listForRange(day, day),
  /**
   * Newest first, unless `sort` says otherwise. Unscheduled blocks are the ones without a date.
   * Repeating ones leave habits out, as they have their own page, and `repeats` says whether
   * ended ones are wanted
   */
  list: async (
    filter: BlockFilter,
    count = limit,
    narrowing: Narrowing = {},
    repeats: RepeatState = 'all',
    sort: BlockSort = 'newest',
  ): Promise<Block[]> => {
    const today = toDay(new Date())
    let ordered = db()
      .from('blocks')
      .select(narrowSelect(withLinks, narrowing))
      // A habit changed from a date onward is listed once, as it is now
      .is('replaced_by', null)
    for (const { column, ascending } of sortColumns[sort]) {
      // Blocks without a date come after the dated ones
      ordered = ordered.order(column, { ascending, nullsFirst: false })
    }
    let query = narrowed(ordered.limit(count), narrowing)
    query =
      filter === 'archived' ? query.not('archived_at', 'is', null) : query.is('archived_at', null)
    if (filter === 'unscheduled') query = query.is('start_date', null)
    if (filter === 'completed' || filter === 'cancelled') query = query.eq('status', filter)
    if (filter === 'repeating') {
      query = query.neq('recurrence_kind', 'none').is('habit_direction', null)
      if (repeats === 'active') query = query.or(`repeat_until.is.null,repeat_until.gte.${today}`)
      if (repeats === 'ended') query = query.lt('repeat_until', today)
    }

    const found = (unwrapList(await query) as object[]).map(withoutNarrowing).map(toBlock)
    if (filter !== 'completed') return found
    // Blocks of a type that completes by itself count as completed once over, though nothing
    // is saved for them
    const events = unwrapList(
      await narrowed(
        db()
          .from('blocks')
          .select(narrowSelect(withLinks.replace('types(', 'types!inner('), narrowing))
          .eq('type.auto_completes', true)
          .is('archived_at', null)
          .eq('recurrence_kind', 'none')
          .is('status', null)
          .lte('start_date', today)
          .order('start_date', { ascending: false })
          .limit(limit),
        narrowing,
      ),
    ) as object[]
    const over = events
      .map(withoutNarrowing)
      .map(toBlock)
      .filter((block) => blockStatus(block) === 'completed')
    return [...found, ...over].sort((a, b) => b.created_at.localeCompare(a.created_at))
  },
  /** `link` says how a sub-block of a repeating block belongs to it */
  create: async (
    values: BlockInput,
    parentId?: string,
    link?: Pick<BlockChanges, 'parent_day' | 'follows_parent'>,
  ) => {
    const created = unwrap(
      await db()
        .from('blocks')
        .insert({ ...columns(values), parent_id: parentId, ...link })
        .select('id')
        .single(),
    )
    if (!created) throw new Error('The block was not saved')
    await saveLinks(created.id, values)
    const id = created.id
    // A habit with no set schedule that is given a day starts with a record on it
    const { habitDirection, recurrence, startDate, startTime, endDate, endTime } = values
    if (habitDirection && recurrence.kind === 'general' && startDate) {
      const length =
        startTime && endTime
          ? (Date.parse(`${endDate ?? startDate}T${endTime}Z`) -
              Date.parse(`${startDate}T${startTime}Z`)) /
            60_000
          : null
      await blocks.addInstance(created.id, startDate, startTime, length)
    }
    return id
  },
  /** One block, with what differs from its series around a day */
  get: async (id: string, day: string): Promise<Block> => {
    const row = unwrap(await withDays(day, day, true).eq('id', id).single())
    if (!row) throw new Error('The block no longer exists')
    return toBlock(row)
  },
  /** Every block that is inside another */
  listSubBlocks: async (first: string, last = first): Promise<Block[]> =>
    unwrapList(await withDays(first, last).not('parent_id', 'is', null).limit(familyLimit)).map(
      toBlock,
    ),
  /** Every part of a habit, the earliest first */
  versions: async (habitId: string): Promise<Block[]> =>
    unwrapList(
      await db()
        .from('blocks')
        .select(withLinks)
        .or(`id.eq.${habitId},habit_id.eq.${habitId}`)
        .order('start_date', { ascending: true, nullsFirst: true }),
    ).map(toBlock),
  /** Whether anything has been recorded for some blocks */
  hasRecords: async (ids: string[]) => {
    const [saved, amounts] = await Promise.all([
      db().from('occurrences').select('block_id').in('block_id', ids).limit(1),
      db().from('block_progress').select('block_id').in('block_id', ids).limit(1),
    ])
    return unwrapList(saved).length + unwrapList(amounts).length > 0
  },
  /** How many saved days and amounts a block has before a day */
  recordsBefore: async (id: string, day: string) => {
    const [saved, amounts] = await Promise.all([
      db()
        .from('occurrences')
        .select('id', { count: 'exact', head: true })
        .eq('block_id', id)
        .lt('occurs_on', day),
      db()
        .from('block_progress')
        .select('id', { count: 'exact', head: true })
        .eq('block_id', id)
        .lt('logged_on', day),
    ])
    unwrap(saved)
    unwrap(amounts)
    return (saved.count ?? 0) + (amounts.count ?? 0)
  },
  /** Deletes the saved days and amounts of a block before a day */
  clearBefore: async (id: string, day: string) => {
    unwrap(await db().from('occurrences').delete().eq('block_id', id).lt('occurs_on', day))
    unwrap(await db().from('block_progress').delete().eq('block_id', id).lt('logged_on', day))
  },
  /** Deletes every part of a habit */
  removeHabit: async (habitId: string) =>
    unwrap(await db().from('blocks').delete().or(`id.eq.${habitId},habit_id.eq.${habitId}`)),
  /** The newest blocks, briefly: for naming parents, and choosing blocks to attach or relate */
  directory: async (): Promise<BlockEntry[]> =>
    unwrapList(
      await db()
        .from('blocks')
        .select('id, title, icon, type_id, parent_id, recurrence_kind, status, replaced_by')
        .is('archived_at', null)
        .order('created_at', { ascending: false })
        .limit(familyLimit),
    ),
  /**
   * One-time blocks with a date: those still open from before today, and all from today on.
   * With `finished`, completed and cancelled ones too
   */
  listDated: async (today: string, finished: boolean): Promise<Block[]> => {
    const dated = () => {
      const query = db()
        .from('blocks')
        .select(withLinks)
        .eq('recurrence_kind', 'none')
        .is('archived_at', null)
      return finished ? query : query.is('status', null)
    }
    const [overdue, coming] = await Promise.all([
      dated().lt('start_date', today).order('start_date', { ascending: false }).limit(100),
      dated().gte('start_date', today).order('start_date').limit(400),
    ])
    return [...unwrapList(overdue).reverse(), ...unwrapList(coming)].map(toBlock)
  },
  /**
   * One-time blocks that are over and were never marked: from before a day, with nothing
   * set as their status. Habits stay out, as they are kept on the Habits page
   */
  listOverdue: async (today: string): Promise<Block[]> =>
    unwrapList(
      await db()
        .from('blocks')
        .select(withLinks)
        .eq('recurrence_kind', 'none')
        .is('archived_at', null)
        .is('status', null)
        .is('habit_direction', null)
        .lt('start_date', today)
        .or(`end_date.is.null,end_date.lt.${today}`)
        .order('start_date', { ascending: false })
        .limit(limit * 2),
    ).map(toBlock),
  /** Links a block to these Goals & Projects items and no others, on every day of it */
  setGoals: saveGoals,
  /** Links a block to one more item */
  linkGoal: async (blockId: string, goalId: string) =>
    unwrap(await db().from('block_goals').insert({ block_id: blockId, goal_id: goalId })),
  unlinkGoal: async (blockId: string, goalId: string) =>
    unwrap(await db().from('block_goals').delete().eq('block_id', blockId).eq('goal_id', goalId)),
  /**
   * The blocks linked to some items, as they are now: with their saved days, for counting
   * what was done. Older versions of a habit stay out, as their latest stands for them
   */
  listForGoals: async (goalIds: string[]): Promise<Block[]> => {
    if (goalIds.length === 0) return []
    const links = unwrapList(
      await db().from('block_goals').select('block_id').in('goal_id', goalIds),
    )
    const ids = [...new Set(links.map((link) => link.block_id))]
    if (ids.length === 0) return []
    return unwrapList(
      await db()
        .from('blocks')
        .select(`${withLinks}, occurrences(*)`)
        .in('id', ids)
        .is('archived_at', null)
        .is('replaced_by', null),
    ).map(toBlock)
  },
  /** Gives a block these categories and no others */
  setCategories: async (id: string, categoryIds: string[]) => {
    unwrap(await db().from('block_categories').delete().eq('block_id', id))
    if (categoryIds.length) {
      unwrap(
        await db()
          .from('block_categories')
          .insert(categoryIds.map((category_id) => ({ block_id: id, category_id }))),
      )
    }
  },
  /**
   * Archives a block with everything inside it and, for a habit, all its parts. Giving
   * `false` brings them back
   */
  archive: async (id: string, archive = true) =>
    unwrap(await db().rpc('archive_block_tree', { target: id, archive })),
  /** Deletes a block along with everything inside it. `remove` keeps the sub-blocks */
  removeTree: async (id: string) => unwrap(await db().rpc('delete_block_tree', { target: id })),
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
  /** Moves a repeating block to other days. Gives the id of the part that moved */
  shiftSeries: async (id: string, fromDay: string | null, shift: SeriesShift): Promise<string> => {
    const part = unwrap(
      await db().rpc('shift_series', {
        target: id,
        new_rule: shift.rule,
        start_shift: shift.startShift,
        day_shift: shift.dayShift,
        from_day: fromDay ?? undefined,
        moved_weekday: shift.weekday ?? undefined,
      }),
    )
    if (!part) throw new Error('The block was not moved')
    return part
  },
  /** Some blocks, with what differs from their series around a day */
  listByIds: async (ids: string[], day: string): Promise<Block[]> =>
    ids.length ? unwrapList(await withDays(day, day).in('id', ids)).map(toBlock) : [],
  /** The blocks of a type, with what differs from their series around a day */
  listByType: async (typeId: string, day: string): Promise<Block[]> =>
    unwrapList(
      await withDays(day, day)
        .eq('type_id', typeId)
        .order('created_at', { ascending: true })
        .limit(familyLimit),
    ).map(toBlock),
  /** The amounts recorded between two days */
  listProgress: async (first: string, last: string): Promise<Progress[]> =>
    unwrapList(
      await db()
        .from('block_progress')
        .select('block_id, logged_on, amount')
        .gte('logged_on', first)
        .lte('logged_on', last),
    ),
  /** Adds to a day's amount, or takes from it. Gives back the new amount */
  addProgress: async (blockId: string, day: string, delta: number): Promise<number> =>
    unwrap(await db().rpc('add_progress', { target: blockId, day, delta })) ?? 0,
  setProgress: async (blockId: string, day: string, amount: number): Promise<number> => {
    unwrap(
      await db()
        .from('block_progress')
        .upsert(
          { block_id: blockId, logged_on: day, amount },
          { onConflict: 'block_id,logged_on' },
        ),
    )
    return amount
  },
  /** The blocks that can be planned: repeating ones, undated ones and habits */
  listPlannable: async (habitTypeId: string | undefined): Promise<Block[]> => {
    const kinds = ['recurrence_kind.neq.none', 'start_date.is.null']
    if (habitTypeId) kinds.push(`type_id.eq.${habitTypeId}`)
    return unwrapList(
      await db()
        .from('blocks')
        .select(withLinks)
        .is('archived_at', null)
        .or(kinds.join(','))
        .order('created_at', { ascending: false })
        .limit(familyLimit),
    ).map(toBlock)
  },
  /** Puts another instance of a block on a day, beside any its repeat rule gives */
  addInstance: async (
    blockId: string,
    day: string,
    startTime: string | null,
    duration: number | null,
    status: 'completed' | null = null,
  ) => {
    const taken = unwrapList(
      await db()
        .from('occurrences')
        .select('occurs_at')
        .eq('block_id', blockId)
        .eq('occurs_on', day)
        .eq('added', true),
    )
    // Told apart by seconds past midnight
    const highest = Math.max(
      0,
      ...taken.map((row) => {
        const [, minutes, seconds] = row.occurs_at.split(':').map(Number)
        return minutes! * 60 + seconds!
      }),
    )
    const next = highest + 1
    const pad = (value: number) => String(value).padStart(2, '0')
    const at = `00:${pad(Math.floor(next / 60))}:${pad(next % 60)}`
    unwrap(
      await db()
        .from('occurrences')
        .insert({
          block_id: blockId,
          occurs_on: day,
          occurs_at: at,
          added: true,
          start_time: startTime,
          duration_minutes: duration,
          ...(status ? { status } : {}),
        }),
    )
    return { on: day, at }
  },
  /** Takes an added instance off its day */
  removeInstance: async (blockId: string, { on, at }: Slot) =>
    unwrap(
      await db()
        .from('occurrences')
        .delete()
        .match({ block_id: blockId, occurs_on: on, occurs_at: at, added: true }),
    ),
  /** Deletes one day of a repeating block */
  removeDay: async (blockId: string, { on, at }: Slot) =>
    unwrap(await db().rpc('remove_day', { target: blockId, day_on: on, day_at: at })),
  /** Forgets what is saved for the days from one on, when a series ends before them */
  clearDays: async (blockId: string, fromDay: string) =>
    unwrap(
      await db().from('occurrences').delete().eq('block_id', blockId).gte('occurs_on', fromDay),
    ),
  /** Makes one day of a repeating block into a block of its own, at these dates and times */
  detachDay: async (
    blockId: string,
    { on, at }: Slot,
    when: Pick<BlockRow, 'start_date' | 'end_date' | 'start_time' | 'end_time' | 'time_zone'>,
  ) => {
    const single = unwrap(
      await db().rpc('detach_day', {
        target: blockId,
        day_on: on,
        day_at: at,
        new_start_date: when.start_date!,
        // The database takes empty values here, which its types don't show
        new_end_date: when.end_date!,
        new_start_time: when.start_time!,
        new_end_time: when.end_time!,
        new_time_zone: when.time_zone!,
      }),
    )
    if (!single) throw new Error('The day was not detached')
    return single
  },
  /** Splits a repeating block at a day. Gives the id of the part from that day on */
  splitSeries: async (id: string, fromDay: string): Promise<string> => {
    const part = unwrap(await db().rpc('split_series', { target: id, from_day: fromDay }))
    if (!part) throw new Error('The block was not split')
    return part
  },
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

/** Ids in the order the database keeps a pair */
const pair = (a: string, b: string) =>
  a < b ? { block_a: a, block_b: b } : { block_a: b, block_b: a }

export const relations = {
  list: async (): Promise<Relation[]> =>
    unwrapList(await db().from('block_relations').select('block_a, block_b')),
  add: async (a: string, b: string) =>
    unwrap(await db().from('block_relations').insert(pair(a, b))),
  remove: async (a: string, b: string) =>
    unwrap(await db().from('block_relations').delete().match(pair(a, b))),
}

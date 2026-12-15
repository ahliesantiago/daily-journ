import type { Database } from './database.types'
import { unwrap, unwrapList } from './query'
import { getSupabase } from './supabase'

/** An item under Goals & Projects */
export type Goal = Database['public']['Tables']['goals']['Row']
export type GoalStatus = 'active' | 'done' | 'archived'
export type ChecklistItem = Database['public']['Tables']['goal_checklist_items']['Row']

/** What the item's form sets */
export type GoalFields = Pick<Goal, 'title' | 'description' | 'target_date' | 'parent_id'>

const db = () => getSupabase()

export const goals = {
  /** Every item, oldest first, so they keep their places */
  list: async (): Promise<Goal[]> =>
    unwrapList(await db().from('goals').select('*').order('created_at')),
  /** The titles of some items, such as the ones a block is linked to */
  titles: async (ids: string[]): Promise<Pick<Goal, 'id' | 'title' | 'status'>[]> =>
    ids.length === 0
      ? []
      : unwrapList(await db().from('goals').select('id, title, status').in('id', ids)),
  create: async (fields: GoalFields): Promise<Goal> =>
    unwrap(await db().from('goals').insert(fields).select().single())!,
  update: async (id: string, changes: Partial<GoalFields> & { status?: GoalStatus }) =>
    unwrap(await db().from('goals').update(changes).eq('id', id)),
  /** Deletes an item. Items inside it stay, on their own */
  remove: async (id: string) => unwrap(await db().from('goals').delete().eq('id', id)),
}

export const checklist = {
  /** Every checklist item, in order within each item */
  list: async (): Promise<ChecklistItem[]> =>
    unwrapList(
      await db().from('goal_checklist_items').select('*').order('position').order('created_at'),
    ),
  add: async (goalId: string, title: string, position: number) =>
    unwrap(await db().from('goal_checklist_items').insert({ goal_id: goalId, title, position })),
  update: async (
    id: string,
    changes: Partial<Pick<ChecklistItem, 'title' | 'done' | 'position'>>,
  ) => unwrap(await db().from('goal_checklist_items').update(changes).eq('id', id)),
  remove: async (id: string) =>
    unwrap(await db().from('goal_checklist_items').delete().eq('id', id)),
}

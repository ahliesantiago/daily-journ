import type { Database } from './database.types'
import { unwrap, unwrapList } from './query'
import { getSupabase } from './supabase'

type Tables = Database['public']['Tables']
export type FocusGroup = Tables['focus_groups']['Row']
export type Entry = Tables['schedule_template_items']['Row']
export type EntryValues = Omit<
  Tables['schedule_template_items']['Insert'],
  'id' | 'user_id' | 'template_id' | 'created_at' | 'updated_at'
>

export interface ScheduleTemplate {
  id: string
  name: string
  description: string
  group_id: string | null
  entries: Entry[]
}

export type TemplateValues = Pick<ScheduleTemplate, 'name' | 'description' | 'group_id'>

const db = () => getSupabase()

export const focusGroups = {
  list: async () => unwrapList(await db().from('focus_groups').select('*').order('created_at')),
  create: async (name: string) => unwrap(await db().from('focus_groups').insert({ name })),
  rename: async (id: string, name: string) =>
    unwrap(await db().from('focus_groups').update({ name }).eq('id', id)),
  remove: async (id: string) => unwrap(await db().from('focus_groups').delete().eq('id', id)),
}

export const schedules = {
  list: async (): Promise<ScheduleTemplate[]> =>
    unwrapList(
      await db().from('schedule_templates').select('*, schedule_template_items(*)').order('name'),
    ).map(({ schedule_template_items, ...template }) => ({
      ...template,
      entries: schedule_template_items,
    })),
  create: async (values: TemplateValues) =>
    unwrap(await db().from('schedule_templates').insert(values)),
  update: async (id: string, values: TemplateValues) =>
    unwrap(await db().from('schedule_templates').update(values).eq('id', id)),
  remove: async (id: string) => unwrap(await db().from('schedule_templates').delete().eq('id', id)),
  addEntry: async (templateId: string, values: EntryValues) =>
    unwrap(
      await db()
        .from('schedule_template_items')
        .insert({ ...values, template_id: templateId }),
    ),
  updateEntry: async (id: string, values: EntryValues) =>
    unwrap(await db().from('schedule_template_items').update(values).eq('id', id)),
  removeEntry: async (id: string) =>
    unwrap(await db().from('schedule_template_items').delete().eq('id', id)),
}

import type { ColoredInput, MetricInput, ScaleInput, TypeInput } from '@/templates/schemas'
import { unwrap, unwrapList } from './query'
import { getSupabase } from './supabase'
import type { Database } from './database.types'

type Tables = Database['public']['Tables']
export type Tag = Tables['tags']['Row']
export type Category = Tables['categories']['Row']
export type BlockType = Tables['types']['Row']
export type Priority = Tables['priorities']['Row']
export type Metric = Tables['metrics']['Row']
export type Frequency = Tables['frequencies']['Row']
export type RatingScale = Tables['rating_scales']['Row']

const db = () => getSupabase()

export const tags = {
  list: async () => unwrapList(await db().from('tags').select('*').order('name')),
  create: async (values: ColoredInput) => unwrap(await db().from('tags').insert(values)),
  /** Makes a tag by its name alone, in the default color, and gives back its id */
  add: async (name: string): Promise<string> =>
    unwrap(await db().from('tags').insert({ name }).select('id').single())!.id,
  update: async (id: string, values: ColoredInput) =>
    unwrap(await db().from('tags').update(values).eq('id', id)),
  remove: async (id: string) => unwrap(await db().from('tags').delete().eq('id', id)),
}

export const categories = {
  list: async () => unwrapList(await db().from('categories').select('*').order('name')),
  create: async (values: ColoredInput) => unwrap(await db().from('categories').insert(values)),
  update: async (id: string, values: ColoredInput) =>
    unwrap(await db().from('categories').update(values).eq('id', id)),
  remove: async (id: string) => unwrap(await db().from('categories').delete().eq('id', id)),
}

export const frequencies = {
  list: async () => unwrapList(await db().from('frequencies').select('*').order('created_at')),
  create: async (name: string) => unwrap(await db().from('frequencies').insert({ name })),
  rename: async (id: string, name: string) =>
    unwrap(await db().from('frequencies').update({ name }).eq('id', id)),
  remove: async (id: string) => unwrap(await db().from('frequencies').delete().eq('id', id)),
}

/** The columns of a type, for the fields that are given */
function typeColumns({ name, description, autoCompletes }: Partial<TypeInput>) {
  return {
    ...(name === undefined ? {} : { name }),
    ...(description === undefined ? {} : { description }),
    ...(autoCompletes === undefined ? {} : { auto_completes: autoCompletes }),
  }
}

export const types = {
  list: async () => unwrapList(await db().from('types').select('*').order('created_at')),
  create: async ({ name, description, autoCompletes }: TypeInput) =>
    unwrap(await db().from('types').insert({ name, description, auto_completes: autoCompletes })),
  update: async (id: string, values: Partial<TypeInput>) =>
    unwrap(await db().from('types').update(typeColumns(values)).eq('id', id)),
  remove: async (id: string) => unwrap(await db().from('types').delete().eq('id', id)),
}

export const priorities = {
  list: async () => unwrapList(await db().from('priorities').select('*').order('position')),
  create: async (name: string, position: number) =>
    unwrap(await db().from('priorities').insert({ name, position })),
  rename: async (id: string, name: string) =>
    unwrap(await db().from('priorities').update({ name }).eq('id', id)),
  /** Saves the order given, highest priority first */
  reorder: async (ids: string[]) => {
    const results = await Promise.all(
      ids.map((id, index) =>
        db()
          .from('priorities')
          .update({ position: index + 1 })
          .eq('id', id),
      ),
    )
    results.forEach(unwrap)
  },
  remove: async (id: string) => unwrap(await db().from('priorities').delete().eq('id', id)),
}

export const ratingScales = {
  list: async () => unwrapList(await db().from('rating_scales').select('*').order('created_at')),
  create: async (values: ScaleInput) => unwrap(await db().from('rating_scales').insert(values)),
  update: async (id: string, values: ScaleInput) =>
    unwrap(await db().from('rating_scales').update(values).eq('id', id)),
  remove: async (id: string) => unwrap(await db().from('rating_scales').delete().eq('id', id)),
}

/** Everything about a metric except its kind, which can't change */
function metricColumns({ name, kind, ratingMax, unit, icon, color, options }: MetricInput) {
  return {
    name,
    icon,
    color: color || null,
    rating_max: kind === 'rating' ? ratingMax : null,
    unit: kind === 'number' ? unit || null : null,
    options: kind === 'choice' ? options.map((option) => ({ ...option })) : null,
  }
}

export const metrics = {
  list: async () => unwrapList(await db().from('metrics').select('*').order('created_at')),
  create: async (values: MetricInput) =>
    unwrap(
      await db()
        .from('metrics')
        .insert({ ...metricColumns(values), kind: values.kind }),
    ),
  update: async (id: string, values: MetricInput) =>
    unwrap(await db().from('metrics').update(metricColumns(values)).eq('id', id)),
  remove: async (id: string) => unwrap(await db().from('metrics').delete().eq('id', id)),
}

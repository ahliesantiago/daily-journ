import type { Database } from './database.types'
import { unwrap, unwrapList } from './query'
import { getSupabase } from './supabase'

export type MetricEntry = Database['public']['Tables']['metric_entries']['Row']

const db = () => getSupabase()

/** What is recorded for metrics, one value a day */
export const metricEntries = {
  listForDay: async (day: string): Promise<MetricEntry[]> =>
    unwrapList(await db().from('metric_entries').select('*').eq('logged_on', day)),
  /** Everything recorded between two days */
  between: async (first: string, last: string): Promise<MetricEntry[]> =>
    unwrapList(
      await db()
        .from('metric_entries')
        .select('*')
        .gte('logged_on', first)
        .lte('logged_on', last)
        .order('logged_on'),
    ),
  save: async (metricId: string, day: string, value: number, note: string) =>
    unwrap(
      await db()
        .from('metric_entries')
        .upsert(
          { metric_id: metricId, logged_on: day, value, note },
          { onConflict: 'metric_id,logged_on' },
        ),
    ),
  remove: async (metricId: string, day: string) =>
    unwrap(
      await db().from('metric_entries').delete().match({ metric_id: metricId, logged_on: day }),
    ),
}

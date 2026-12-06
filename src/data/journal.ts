import type { Database } from './database.types'
import { unwrap, unwrapList } from './query'
import { getSupabase } from './supabase'

export type JournalEntry = Database['public']['Tables']['journal_entries']['Row']

/** What can be written and chosen in an entry */
export type EntryFields = Pick<JournalEntry, 'title' | 'body' | 'color'>

const db = () => getSupabase()

export const journalEntries = {
  get: async (day: string): Promise<JournalEntry | null> =>
    unwrapList(await db().from('journal_entries').select('*').eq('entry_date', day).limit(1))[0] ??
    null,
  /** The newest entries, this many of them */
  latest: async (count: number): Promise<JournalEntry[]> =>
    unwrapList(
      await db()
        .from('journal_entries')
        .select('*')
        .order('entry_date', { ascending: false })
        .limit(count),
    ),
  /** Which days between two have an entry, and its color */
  between: async (first: string, last: string) =>
    unwrapList(
      await db()
        .from('journal_entries')
        .select('entry_date, color')
        .gte('entry_date', first)
        .lte('entry_date', last),
    ),
  save: async (day: string, { title, body, color }: EntryFields) =>
    unwrap(
      await db()
        .from('journal_entries')
        .upsert({ entry_date: day, title, body, color }, { onConflict: 'user_id,entry_date' }),
    ),
  remove: async (day: string) =>
    unwrap(await db().from('journal_entries').delete().eq('entry_date', day)),
}

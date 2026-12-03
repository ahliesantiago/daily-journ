import { unwrap, unwrapList } from './query'
import { getSupabase } from './supabase'

/** How many past blocks to read titles from */
const limit = 1000

/** Titles of past blocks, newest first. Repeated titles repeat here */
export async function listTitles() {
  const rows = unwrapList(
    await getSupabase()
      .from('blocks')
      .select('title')
      .order('created_at', { ascending: false })
      .limit(limit),
  )
  return rows.map((row) => row.title)
}

/** Titles the user removed from the suggestions, in lower case */
export async function listHidden() {
  const rows = unwrapList(await getSupabase().from('hidden_title_suggestions').select('title_key'))
  return rows.map((row) => row.title_key)
}

/** Takes a title out of the suggestions. The blocks that use it stay */
export async function hideTitle(titleKey: string) {
  unwrap(
    await getSupabase()
      .from('hidden_title_suggestions')
      .upsert({ title_key: titleKey }, { onConflict: 'user_id,title_key', ignoreDuplicates: true }),
  )
}

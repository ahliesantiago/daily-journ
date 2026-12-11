import type { Json } from './database.types'
import type { Planned } from '@/notifications/reminders'
import { unwrap } from './query'
import { getSupabase } from './supabase'

export const reminders = {
  /**
   * Puts these reminders in place of the ones planned before. Snoozed ones stay while their
   * day is among `open`
   */
  replace: async (planned: Planned[], open: string[]) =>
    unwrap(
      await getSupabase().rpc('replace_reminders', { planned: planned as unknown as Json, open }),
    ),
}

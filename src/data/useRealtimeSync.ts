import type { SupabaseClient } from '@supabase/supabase-js'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'

/** Tables whose changes also change what another table's queries show */
const alsoRefreshes: Record<string, string> = {
  block_tags: 'blocks',
  block_categories: 'blocks',
  block_goals: 'blocks',
  occurrences: 'blocks',
  schedule_template_items: 'schedule_templates',
}

/** Changes arriving this close together are refetched once, such as a block and its tags */
export const gatherFor = 300

/** On first connecting, data loaded this recently is taken as current rather than loaded again */
export const freshFor = 10_000

/**
 * Refetches data when it changes on any device.
 * Query keys must start with the table name, such as ['settings'].
 * Use it once, while a user is signed in.
 */
export function useRealtimeSync(supabase: Pick<SupabaseClient, 'channel' | 'removeChannel'>) {
  const queryClient = useQueryClient()

  useEffect(() => {
    const changed = new Set<string>()
    let timer: ReturnType<typeof setTimeout> | undefined
    let connected = false

    function refetchChanged() {
      timer = undefined
      for (const table of changed) void queryClient.invalidateQueries({ queryKey: [table] })
      changed.clear()
    }

    const channel = supabase
      .channel('database-changes')
      .on('postgres_changes', { event: '*', schema: 'public' }, ({ table }) => {
        changed.add(table)
        const parent = alsoRefreshes[table]
        if (parent) changed.add(parent)
        timer ??= setTimeout(refetchChanged, gatherFor)
      })
      .subscribe((status) => {
        if (status !== 'SUBSCRIBED') return
        if (connected) {
          // Changes made while disconnected aren't replayed, so refetch everything
          void queryClient.invalidateQueries()
          return
        }
        connected = true
        // The app has just loaded most of its data, so only what was loaded earlier, such as
        // data kept on the device from last time, is refetched; and not what is loading now
        const before = Date.now() - freshFor
        void queryClient.invalidateQueries({
          predicate: (query) =>
            query.state.status === 'success' &&
            query.state.fetchStatus !== 'fetching' &&
            query.state.dataUpdatedAt < before,
        })
      })

    return () => {
      clearTimeout(timer)
      void supabase.removeChannel(channel)
    }
  }, [supabase, queryClient])
}

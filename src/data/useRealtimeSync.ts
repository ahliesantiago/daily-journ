import type { SupabaseClient } from '@supabase/supabase-js'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'

/**
 * Refetches data when it changes on any device.
 * Query keys must start with the table name, such as ['settings'].
 * Use it once, while a user is signed in.
 */
export function useRealtimeSync(supabase: Pick<SupabaseClient, 'channel' | 'removeChannel'>) {
  const queryClient = useQueryClient()

  useEffect(() => {
    const channel = supabase
      .channel('database-changes')
      .on('postgres_changes', { event: '*', schema: 'public' }, ({ table }) => {
        void queryClient.invalidateQueries({ queryKey: [table] })
      })
      .subscribe((status) => {
        // Changes made while disconnected aren't replayed, so refetch everything
        if (status === 'SUBSCRIBED') void queryClient.invalidateQueries()
      })

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [supabase, queryClient])
}

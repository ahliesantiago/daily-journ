import type { Session } from '@supabase/supabase-js'
import { createContext, useContext } from 'react'

export const SessionContext = createContext<Session | null>(null)

/** The signed-in user's session. Only for screens behind the login */
export function useSession() {
  const session = useContext(SessionContext)
  if (!session) throw new Error('useSession needs a signed-in user')
  return session
}

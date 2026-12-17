import type { Session } from '@supabase/supabase-js'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type ReactNode } from 'react'
import { Route, Routes } from 'react-router'
import { Button } from '@/components/ui/button'
import { isSetupComplete, watchSession } from '@/data/account'
import { forgetKept } from '@/data/cache'
import { getSupabase, isConfigured } from '@/data/supabase'
import { useRealtimeSync } from '@/data/useRealtimeSync'
import { SessionContext } from './authContext'
import { AuthLayout } from './AuthLayout'
import { ForgotPasswordPage } from './ForgotPasswordPage'
import { LoginPage } from './LoginPage'
import { ExpiredLinkPage } from './ResetPasswordPage'
import { SetupPage } from './SetupPage'

/** Shows the app only to a signed-in user */
export function AuthGate({ children }: { children: ReactNode }) {
  if (!isConfigured) {
    return (
      <AuthLayout title="Database not connected">
        <p>
          Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_PUBLISHABLE_KEY</code>, then
          build the app again. The README explains how.
        </p>
      </AuthLayout>
    )
  }
  return <SessionGate>{children}</SessionGate>
}

function SessionGate({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  // Undefined until the saved session has been read
  const [session, setSession] = useState<Session | null>()

  useEffect(
    () =>
      watchSession((next) => {
        // Nothing fetched while signed in stays in memory, or on the device, after signing out
        if (!next) {
          queryClient.removeQueries()
          void forgetKept()
        }
        setSession(next)
      }),
    [queryClient],
  )

  if (session === undefined) return <AuthLayout title="Loading…" />
  if (!session) return <SignedOut />
  return (
    <SessionContext value={session}>
      <SignedIn>{children}</SignedIn>
    </SessionContext>
  )
}

function SignedIn({ children }: { children: ReactNode }) {
  useRealtimeSync(getSupabase())
  return children
}

function SignedOut() {
  const setup = useQuery({ queryKey: ['setup'], queryFn: isSetupComplete, staleTime: 0 })

  if (setup.isPending) return <AuthLayout title="Loading…" />
  if (setup.isError) {
    return (
      <AuthLayout title="Can't reach the database">
        <p className="mb-4 text-sm text-muted-foreground">{setup.error.message}</p>
        <Button onClick={() => void setup.refetch()}>Try again</Button>
      </AuthLayout>
    )
  }
  if (!setup.data) return <SetupPage />
  return (
    <Routes>
      <Route path="forgot-password" element={<ForgotPasswordPage />} />
      <Route path="reset-password" element={<ExpiredLinkPage />} />
      <Route path="*" element={<LoginPage />} />
    </Routes>
  )
}

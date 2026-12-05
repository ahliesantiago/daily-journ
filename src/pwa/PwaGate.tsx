import { useState, type ReactNode } from 'react'
import { AuthLayout } from '@/auth/AuthLayout'
import { UpdatePrompt } from './UpdatePrompt'
import { useOnline } from './useOnline'

/**
 * Says when there is no connection, and when a new version is ready. Opened offline, the app
 * waits. Losing the connection later only adds a note, so nothing on screen is lost
 */
export function PwaGate({ children }: { children: ReactNode }) {
  const online = useOnline()
  const [started, setStarted] = useState(online)
  if (online && !started) setStarted(true)

  return (
    <>
      {started ? (
        children
      ) : (
        <AuthLayout title="You're offline">
          <p>Your data needs a connection. The app carries on by itself once you're back online.</p>
        </AuthLayout>
      )}
      <div className="fixed right-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] left-3 z-40 flex flex-col gap-2 md:right-4 md:left-auto md:w-80">
        {started && !online && (
          <p
            role="status"
            className="rounded-lg border bg-highlight p-3 text-sm text-highlight-foreground shadow-md"
          >
            You're offline. Changes can't be saved until you reconnect.
          </p>
        )}
        <UpdatePrompt />
      </div>
    </>
  )
}

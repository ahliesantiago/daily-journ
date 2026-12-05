import { useRegisterSW } from 'virtual:pwa-register/react'
import { Button } from '@/components/ui/button'
import { watchForUpdates } from './updates'

/** Registers the service worker, and offers a reload when a new version has been downloaded */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW: (_url, registration) => {
      if (registration) watchForUpdates(registration)
    },
  })

  if (!needRefresh) return null
  return (
    <div role="status" className="rounded-lg border bg-popover p-3 text-sm shadow-md">
      <p className="font-medium">New version available</p>
      <div className="mt-2 flex gap-2">
        <Button size="sm" onClick={() => void updateServiceWorker()}>
          Reload
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setNeedRefresh(false)}>
          Later
        </Button>
      </div>
    </div>
  )
}

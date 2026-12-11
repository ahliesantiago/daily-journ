import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useNavigate } from 'react-router'

/**
 * Opens the page a tapped notification points to, when the app is already open. Loads the
 * blocks again after a notification's button changed one
 */
export function NotificationLinks() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    const container = navigator.serviceWorker
    function open(event: MessageEvent) {
      const data = event.data as { type?: string; path?: unknown } | null
      if (data?.type === 'open' && typeof data.path === 'string' && data.path.startsWith('/')) {
        void navigate(data.path)
      }
      if (data?.type === 'changed') void queryClient.invalidateQueries({ queryKey: ['blocks'] })
    }
    container.addEventListener('message', open)
    return () => container.removeEventListener('message', open)
  }, [navigate, queryClient])
  return null
}

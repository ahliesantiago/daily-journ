import { Suspense } from 'react'
import { Outlet, useLocation } from 'react-router'
import { ActivityBar } from './ActivityBar'
import { MobileMenu } from './MobileMenu'
import { PageLoadBoundary } from './PageLoadBoundary'
import { Sidebar } from './Sidebar'
import { NotificationLinks } from '@/notifications/NotificationLinks'
import { ReminderPlanner } from '@/notifications/ReminderPlanner'
import { RatingPrompt } from '@/ratings/RatingPrompt'
import { useSyncedThemeColor } from '@/theme/useSyncedThemeColor'

export function AppLayout() {
  useSyncedThemeColor()
  const { pathname } = useLocation()

  return (
    <div className="flex min-h-dvh">
      <ActivityBar />
      <Sidebar />
      <main className="relative min-w-0 flex-1 pt-[max(0.75rem,env(safe-area-inset-top))] pr-[max(0.75rem,env(safe-area-inset-right))] pb-[calc(1.5rem+env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] md:p-8">
        <MobileMenu />
        <PageLoadBoundary path={pathname}>
          <Suspense fallback={<p className="pt-14 text-muted-foreground md:pt-0">Loading…</p>}>
            <Outlet />
          </Suspense>
        </PageLoadBoundary>
        <RatingPrompt />
        <NotificationLinks />
        <ReminderPlanner />
      </main>
    </div>
  )
}

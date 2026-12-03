import { Outlet } from 'react-router'
import { BottomNav } from './BottomNav'
import { Sidebar } from './Sidebar'
import { useSyncedThemeColor } from '@/theme/useSyncedThemeColor'

export function AppLayout() {
  useSyncedThemeColor()

  return (
    <div className="flex min-h-dvh">
      <Sidebar />
      {/* The bottom padding keeps content clear of the bottom navigation */}
      <main className="min-w-0 flex-1 p-4 pb-[calc(5rem+env(safe-area-inset-bottom))] md:p-8">
        <Outlet />
      </main>
      <BottomNav />
    </div>
  )
}

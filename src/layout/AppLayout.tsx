import { Outlet } from 'react-router'
import { MobileMenu } from './MobileMenu'
import { Sidebar } from './Sidebar'
import { useSyncedThemeColor } from '@/theme/useSyncedThemeColor'

export function AppLayout() {
  useSyncedThemeColor()

  return (
    <div className="flex min-h-dvh">
      <Sidebar />
      <main className="relative min-w-0 flex-1 p-3 pb-[calc(1.5rem+env(safe-area-inset-bottom))] md:p-8">
        <MobileMenu />
        <Outlet />
      </main>
    </div>
  )
}

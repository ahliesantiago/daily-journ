import { NavLink } from 'react-router'
import { cn } from '@/lib/utils'
import { pages } from '@/pages/pages'

export function BottomNav() {
  return (
    <nav
      aria-label="Bottom"
      className="fixed inset-x-0 bottom-0 z-10 flex border-t bg-card pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {pages
        .filter((page) => page.inBottomNav)
        .map(({ path, title, navLabel, icon: Icon }) => (
          <NavLink
            key={path}
            to={path}
            end={path === '/'}
            className={({ isActive }) =>
              cn(
                'flex min-w-0 flex-1 flex-col items-center gap-1 py-2 text-xs font-medium',
                isActive ? 'text-primary' : 'text-muted-foreground',
              )
            }
          >
            <Icon aria-hidden className="size-5" />
            {navLabel ?? title}
          </NavLink>
        ))}
    </nav>
  )
}

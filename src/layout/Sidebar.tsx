import { NavLink } from 'react-router'
import { cn } from '@/lib/utils'
import { pages } from '@/pages/pages'

export function Sidebar() {
  return (
    <aside className="sticky top-0 hidden h-dvh w-56 shrink-0 overflow-y-auto border-r bg-card p-3 md:block">
      <p className="px-3 py-2 text-lg font-semibold text-primary">Daily Journ</p>
      <nav aria-label="Sidebar" className="mt-3 flex flex-col gap-1">
        {pages.map(({ path, title, icon: Icon }) => (
          <NavLink
            key={path}
            to={path}
            end={path === '/'}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-accent text-accent-foreground'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground',
              )
            }
          >
            <Icon aria-hidden className="size-5" />
            {title}
          </NavLink>
        ))}
      </nav>
    </aside>
  )
}

import { Menu } from 'lucide-react'
import { useState } from 'react'
import { NavLink } from 'react-router'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { pages } from '@/pages/pages'

/**
 * On small screens, the pages are behind a menu button, so they take no height. It stays at the
 * top as the page scrolls, beside the page's heading
 */
export function MobileMenu() {
  const [open, setOpen] = useState(false)

  return (
    <div className="md:hidden">
      <Button
        variant="ghost"
        size="icon"
        aria-label="Menu"
        aria-haspopup="dialog"
        className="fixed top-[max(0.75rem,env(safe-area-inset-top))] left-[max(0.5rem,env(safe-area-inset-left))] z-40"
        onClick={() => setOpen(true)}
      >
        <Menu aria-hidden className="size-5" />
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        {open && (
          <DialogContent
            title="Daily Journ"
            description="Go to another page"
            className="right-auto w-64 max-w-[85vw] border-r"
          >
            <nav aria-label="Menu" className="flex flex-col gap-1">
              {pages.map(({ path, title, icon: Icon }) => (
                <NavLink
                  key={path}
                  to={path}
                  end={path === '/'}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium',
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
          </DialogContent>
        )}
      </Dialog>
    </div>
  )
}

import { Link } from 'react-router'
import { Page } from './Page'
import { dashboard, pages } from './pages'

export function DashboardPage() {
  return (
    <Page page={dashboard}>
      <nav aria-label="All pages">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
          {pages
            .filter((page) => page !== dashboard)
            .map(({ path, title, icon: Icon }) => (
              <li key={path}>
                <Link
                  to={path}
                  className="flex flex-col items-center gap-3 rounded-xl border bg-card p-5 text-card-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                >
                  <span className="rounded-full bg-highlight p-3 text-highlight-foreground">
                    <Icon aria-hidden className="size-6" />
                  </span>
                  <span className="text-sm font-medium">{title}</span>
                </Link>
              </li>
            ))}
        </ul>
      </nav>
    </Page>
  )
}

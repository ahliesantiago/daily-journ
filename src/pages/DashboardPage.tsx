import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { toDay } from '@/calendar/dates'
import { useMediaQuery, wideScreen } from '@/calendar/useMediaQuery'
import { useNow } from '@/calendar/useNow'
import { DayOverview } from '@/dashboard/DayOverview'
import { greeting } from '@/dashboard/greeting'
import { HabitsPanel } from '@/dashboard/HabitsPanel'
import { JournalPanel } from '@/dashboard/JournalPanel'
import { MetricsPanel } from '@/dashboard/MetricsPanel'
import { getProfile } from '@/data/account'
import { defaultSettings } from '@/data/settings'
import { useSettings } from '@/data/useSettings'
import { Page } from './Page'
import { dashboard, pages } from './pages'

export function DashboardPage() {
  const wide = useMediaQuery(wideScreen)
  // Moves on to the new day at midnight
  const today = toDay(useNow())
  const profile = useQuery({ queryKey: ['profiles'], queryFn: getProfile })
  const settings = useSettings()
  // Chosen once for each visit
  const [visit] = useState(() => ({ at: new Date(), pick: Math.random() }))

  return (
    <Page page={dashboard} heading={greeting(profile.data?.name, visit.at, visit.pick)}>
      {/* On larger screens the sidebar already has every page */}
      <nav aria-label="All pages" className="md:hidden">
        <ul className="grid grid-cols-4 gap-2 md:flex md:flex-wrap">
          {pages
            .filter((page) => page !== dashboard)
            .map(({ path, title, icon: Icon }) => (
              <li key={path}>
                <Link
                  to={path}
                  className="flex h-full flex-col items-center gap-1.5 rounded-xl border bg-card px-1 py-2.5 text-card-foreground transition-colors hover:bg-accent hover:text-accent-foreground md:flex-row md:gap-2 md:px-3 md:py-2"
                >
                  <span className="rounded-full bg-highlight p-1.5 text-highlight-foreground">
                    <Icon aria-hidden className="size-4" />
                  </span>
                  <span className="text-xs font-medium md:text-sm">{title}</span>
                </Link>
              </li>
            ))}
        </ul>
      </nav>
      <div className="mt-4 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_24rem]">
        {/* The hours need a larger screen */}
        {wide && <DayOverview day={today} />}
        <div className="flex min-w-0 flex-col gap-5 lg:max-h-[max(34rem,calc(100dvh-12rem))] lg:overflow-y-auto lg:pr-1">
          <MetricsPanel day={today} startAs={(settings.data ?? defaultSettings).metricsView} />
          <JournalPanel day={today} />
          <HabitsPanel day={today} />
        </div>
      </div>
    </Page>
  )
}

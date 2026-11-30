import {
  CalendarDays,
  House,
  LayoutList,
  ListChecks,
  NotebookPen,
  Settings,
  Shapes,
  type LucideIcon,
} from 'lucide-react'

export interface PageInfo {
  path: string
  title: string
  /** Shorter name used in the navigation bars */
  navLabel?: string
  icon: LucideIcon
  /** Whether the page fits in the bottom navigation on small screens */
  inBottomNav: boolean
}

export const dashboard: PageInfo = {
  path: '/',
  title: 'Dashboard',
  navLabel: 'Home',
  icon: House,
  inBottomNav: true,
}

export const blocks: PageInfo = {
  path: '/blocks',
  title: 'Blocks',
  icon: LayoutList,
  inBottomNav: true,
}

export const calendar: PageInfo = {
  path: '/calendar',
  title: 'Calendar',
  icon: CalendarDays,
  inBottomNav: true,
}

export const planning: PageInfo = {
  path: '/planning',
  title: 'Planning',
  icon: ListChecks,
  inBottomNav: false,
}

export const journal: PageInfo = {
  path: '/journal',
  title: 'Journal',
  icon: NotebookPen,
  inBottomNav: false,
}

export const templates: PageInfo = {
  path: '/templates',
  title: 'Templates',
  icon: Shapes,
  inBottomNav: true,
}

export const settings: PageInfo = {
  path: '/settings',
  title: 'Settings',
  icon: Settings,
  inBottomNav: true,
}

/** In navigation order */
export const pages = [dashboard, blocks, calendar, planning, journal, templates, settings]

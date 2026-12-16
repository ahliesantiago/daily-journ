import {
  CalendarDays,
  Gauge,
  ChartColumn,
  House,
  LayoutList,
  NotebookPen,
  Repeat,
  Settings,
  Shapes,
  Target,
  type LucideIcon,
} from 'lucide-react'

export interface PageInfo {
  path: string
  title: string
  icon: LucideIcon
}

export const dashboard: PageInfo = {
  path: '/',
  title: 'Dashboard',
  icon: House,
}

export const blocks: PageInfo = {
  path: '/blocks',
  title: 'Blocks',
  icon: LayoutList,
}

export const calendar: PageInfo = {
  path: '/calendar',
  title: 'Calendar',
  icon: CalendarDays,
}

export const habits: PageInfo = {
  path: '/habits',
  title: 'Habits',
  icon: Repeat,
}

export const goals: PageInfo = {
  path: '/goals',
  title: 'Goals & Projects',
  icon: Target,
}

export const journal: PageInfo = {
  path: '/journal',
  title: 'Journal',
  icon: NotebookPen,
}

export const metrics: PageInfo = {
  path: '/metrics',
  title: 'Metrics',
  icon: Gauge,
}

export const statistics: PageInfo = {
  path: '/statistics',
  title: 'Statistics',
  icon: ChartColumn,
}

export const templates: PageInfo = {
  path: '/templates',
  title: 'Templates',
  icon: Shapes,
}

export const settings: PageInfo = {
  path: '/settings',
  title: 'Settings',
  icon: Settings,
}

/** In navigation order */
export const pages = [
  dashboard,
  calendar,
  blocks,
  habits,
  goals,
  templates,
  journal,
  metrics,
  statistics,
  settings,
]

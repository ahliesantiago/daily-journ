import {
  CalendarDays,
  ChartColumn,
  House,
  LayoutList,
  ListChecks,
  NotebookPen,
  Repeat,
  Settings,
  Shapes,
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

export const planning: PageInfo = {
  path: '/planning',
  title: 'Planning',
  icon: ListChecks,
}

export const habits: PageInfo = {
  path: '/habits',
  title: 'Habits',
  icon: Repeat,
}

export const journal: PageInfo = {
  path: '/journal',
  title: 'Journal',
  icon: NotebookPen,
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
  blocks,
  calendar,
  planning,
  habits,
  journal,
  statistics,
  templates,
  settings,
]

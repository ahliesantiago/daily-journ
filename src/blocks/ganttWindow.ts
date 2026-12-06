import { startOfWeek } from '@/calendar/dates'
import type { WeekStart } from '@/data/settings'

/** The days a Gantt chart shows at once */
export const ganttDays = 28

/** The day the chart opens on: the start of this week */
export const ganttStart = (today: string, weekStartsOn: WeekStart) =>
  startOfWeek(today, weekStartsOn)

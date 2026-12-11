import { toDay } from '@/calendar/dates'
import { blocks } from '@/data/blocks'
import { devices } from '@/data/devices'
import { reminders } from '@/data/reminders'
import { getSettings } from '@/data/settings'
import { planRange, planReminders } from './reminders'

/** Plans the next two weeks of reminders again, when the user has a device to send them to */
export async function replanReminders() {
  if (!(await devices.any())) return
  const now = new Date()
  const today = toDay(now)
  const { first, last } = planRange(today)
  const [settings, list] = await Promise.all([getSettings(), blocks.listForRange(first, last)])
  const { planned, open } = planReminders(list, {
    today,
    now,
    leadMinutes: settings.reminderMinutes,
    defaultDuration: settings.defaultDurationMinutes,
  })
  await reminders.replace(planned, open)
}

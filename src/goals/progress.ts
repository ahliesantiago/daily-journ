import { blockStatus } from '@/calendar/events'
import type { Block } from '@/data/blocks'
import type { ChecklistItem } from '@/data/goals'
import { hasStreak, statsOf, streaks, summarize, type Context, type Summary } from '@/stats/engine'

/** One-time blocks other than habits finish, so they count as steps along with the checklist */
const isStep = (block: Block) => block.recurrence_kind === 'none' && !block.habit_direction

/**
 * How many steps are done: checklist items, and linked one-time blocks. Cancelled blocks
 * aren't steps any more
 */
export function stepsDone(checklist: ChecklistItem[], linked: Block[], now = new Date()) {
  const blocks = linked.filter(isStep).map((block) => blockStatus(block, now))
  const kept = blocks.filter((status) => status !== 'cancelled')
  return {
    done:
      checklist.filter((item) => item.done).length +
      kept.filter((status) => status === 'completed').length,
    total: checklist.length + kept.length,
  }
}

/** How a linked habit did over a range */
export interface HabitProgress {
  block: Block
  summary: Summary
  /** Times done in a row, for habits on a schedule or with a goal per period */
  streak: { current: number; best: number } | null
}

/**
 * What linked blocks came to over a range: each habit's rate and streaks, and the time spent
 * on everything done. `window` starts early enough for streaks to reach back
 */
export function rangeProgress(
  linked: Block[],
  window: string,
  range: { first: string; end: string },
  context: Context,
) {
  let minutes = 0
  const habits: HabitProgress[] = []
  for (const block of linked) {
    const stats = statsOf(block, window, range.end, context)
    const summary = summarize(stats.occasions, range.first, range.end)
    minutes += summary.minutes
    if (!block.habit_direction || block.recurrence_kind === 'none') continue
    // Without a schedule there is nothing due, so the days it was done are the count
    const loose = stats.doneDays.filter((day) => day >= range.first && day <= range.end)
    habits.push({
      block,
      summary: stats.shape === 'loose' ? { ...summary, done: loose.length } : summary,
      streak: hasStreak(stats) ? streaks(stats.occasions) : null,
    })
  }
  habits.sort((a, b) => a.block.title.localeCompare(b.block.title))
  return { minutes, habits }
}

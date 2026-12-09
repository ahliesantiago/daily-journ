import type { Preset, Range } from '@/stats/range'
import { RangeBar } from '@/stats/RangeBar'
import { duration, percent, times } from '@/stats/format'
import type { HabitProgress } from './progress'

/**
 * How far an item has got: its steps, and over a range the time spent and how its habits did.
 * An item holding others counts theirs too
 */
export function GoalProgress({
  steps,
  preset,
  anchor,
  range,
  today,
  counted,
  onRange,
}: {
  steps: { done: number; total: number }
  preset: Preset
  anchor: string
  range: Range
  today: string
  counted: { minutes: number; habits: HabitProgress[] } | null
  onRange: (changes: { range?: Preset; date?: string }) => void
}) {
  const share = steps.total > 0 ? steps.done / steps.total : 0
  return (
    <section aria-labelledby="goal-progress" className="flex flex-col gap-3">
      <h2 id="goal-progress" className="text-base font-medium">
        Progress
      </h2>
      {steps.total > 0 ? (
        <div className="flex flex-col gap-1">
          <p className="text-sm">
            {steps.done} of {steps.total} steps done
          </p>
          <div aria-hidden className="h-2 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary" style={{ width: percent(share) }} />
          </div>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          No steps yet. Checklist items and linked one-time blocks count as steps.
        </p>
      )}
      <div className="flex flex-wrap items-center gap-1.5 md:gap-2">
        <RangeBar preset={preset} anchor={anchor} range={range} today={today} onChange={onRange} />
      </div>
      {counted === null ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : (
        <>
          <p className="text-sm">
            Time spent: <span className="font-medium">{duration(counted.minutes)}</span>
          </p>
          {counted.habits.length > 0 && (
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Linked habits, {range.title}</caption>
              <thead className="text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="py-1 font-medium">
                    Habit
                  </th>
                  <th scope="col" className="py-1 font-medium">
                    Done
                  </th>
                  <th scope="col" className="py-1 font-medium">
                    Rate
                  </th>
                  <th scope="col" className="py-1 font-medium">
                    Streak
                  </th>
                </tr>
              </thead>
              <tbody>
                {counted.habits.map(({ block, summary, streak }) => (
                  <tr key={block.id} className="border-t">
                    <th scope="row" className="py-1.5 pr-2 font-normal">
                      {block.title}
                    </th>
                    <td className="py-1.5 pr-2">{times(summary.done)}</td>
                    <td className="py-1.5 pr-2">
                      {summary.rate === null ? '–' : percent(summary.rate)}
                    </td>
                    <td className="py-1.5">
                      {streak ? `${streak.current} (best ${streak.best})` : '–'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </section>
  )
}

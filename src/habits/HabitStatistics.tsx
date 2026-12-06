import { useState } from 'react'
import { useTemplateLists } from '@/blocks/useTemplateLists'
import { isDay, toDay } from '@/calendar/dates'
import { HabitsTab } from '@/stats/HabitsTab'
import { visible } from '@/stats/filters'
import type { Preset } from '@/stats/range'
import { RangeBar } from '@/stats/RangeBar'
import { useStats } from '@/stats/useStats'

const selectClass =
  'h-8 rounded-md border border-input bg-card px-2 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm'

/** How the habits are doing: their rates and streaks over a week, month or year */
export function HabitStatistics() {
  const today = toDay(new Date())
  const [preset, setPreset] = useState<Preset>('month')
  const [asked, setAsked] = useState(today)
  const anchor = isDay(asked) ? asked : today
  const [category, setCategory] = useState('')
  const stats = useStats(preset, anchor)
  const { ready: lists } = useTemplateLists()
  const scoped = visible(stats.all, { category, type: '' })

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-1.5 md:gap-2">
        <RangeBar
          preset={preset}
          anchor={anchor}
          range={stats.range}
          today={today}
          onChange={(changes) => {
            if (changes.range) setPreset(changes.range)
            if (changes.date) setAsked(changes.date)
          }}
        />
        {lists && lists.categories.length > 0 && (
          <>
            <label className="sr-only" htmlFor="habit-stats-category">
              Category
            </label>
            <select
              id="habit-stats-category"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              className={`${selectClass} ml-auto`}
            >
              <option value="">All categories</option>
              {lists.categories.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </>
        )}
      </div>
      {stats.error && <p role="alert">{stats.error.message}</p>}
      {!stats.error && stats.loading && <p className="text-muted-foreground">Loading…</p>}
      {!stats.loading && <HabitsTab stats={stats} scoped={scoped} preset={preset} />}
    </div>
  )
}

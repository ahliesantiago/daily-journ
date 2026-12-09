import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { useTemplateLists } from '@/blocks/useTemplateLists'
import { addDays, toDay } from '@/calendar/dates'
import { useNow } from '@/calendar/useNow'
import { blocks } from '@/data/blocks'
import { defaultSettings } from '@/data/settings'
import { useSettings } from '@/data/useSettings'
import { habitTypeOf, progressWindow } from '@/habits/habit'
import { rangeFor, type Preset } from '@/stats/range'
import { rangeProgress } from './progress'

/** Streaks look this far back, whatever range is shown, as on the statistics pages */
const lookBack = 400

/**
 * The blocks linked to an item and the items inside it, and what they came to over a range
 */
export function useGoalProgress(goalIds: string[], preset: Preset, anchor: string) {
  const settings = useSettings().data ?? defaultSettings
  const today = toDay(useNow())
  const { ready: lists } = useTemplateLists()
  const earliest = useQuery({
    queryKey: ['blocks', 'earliest'],
    queryFn: blocks.earliest,
    enabled: preset === 'all',
  })
  const range = rangeFor(preset, anchor, settings.weekStartsOn, today, earliest.data ?? null)
  const window = range.first < addDays(today, -lookBack) ? range.first : addDays(today, -lookBack)
  const end = range.last < today ? range.last : today

  const linked = useQuery({
    queryKey: ['blocks', 'goals', ...goalIds],
    queryFn: () => blocks.listForGoals(goalIds),
  })
  const amounts = progressWindow(window, range.last, settings.weekStartsOn)
  const progress = useQuery({
    queryKey: ['block_progress', 'goals', amounts.first, amounts.last],
    queryFn: () => blocks.listProgress(amounts.first, amounts.last),
    placeholderData: keepPreviousData,
  })

  const habitType = lists && habitTypeOf(lists.types)
  const counted = useMemo(() => {
    if (!linked.data || !progress.data) return null
    return rangeProgress(
      linked.data,
      window,
      { first: range.first, end },
      {
        today,
        weekStartsOn: settings.weekStartsOn,
        defaultDuration: settings.defaultDurationMinutes,
        progress: progress.data,
        habitType,
      },
    )
  }, [linked.data, progress.data, window, range.first, end, today, settings, habitType])

  return {
    range,
    today,
    linked: linked.data ?? [],
    counted,
    error: linked.error ?? progress.error,
    loading: !linked.data,
  }
}

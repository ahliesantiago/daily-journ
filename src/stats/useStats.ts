import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { useTemplateLists } from '@/blocks/useTemplateLists'
import { addDays, toDay } from '@/calendar/dates'
import { useNow } from '@/calendar/useNow'
import { blocks } from '@/data/blocks'
import { metricEntries } from '@/data/metrics'
import { defaultSettings } from '@/data/settings'
import { metrics } from '@/data/templates'
import { useSettings } from '@/data/useSettings'
import { habitTypeOf, progressWindow } from '@/habits/habit'
import { joinParts, statsOf, type BlockStats } from './engine'
import { rangeFor, type Preset } from './range'

/** Streaks look this far back, whatever range is shown */
const lookBack = 400

/** Everything the statistics page works from, for a range, as it stands */
export function useStats(preset: Preset, anchor: string) {
  const settings = useSettings().data ?? defaultSettings
  const today = toDay(useNow())
  const { ready: lists, error: listsError } = useTemplateLists()
  const earliest = useQuery({
    queryKey: ['blocks', 'earliest'],
    queryFn: blocks.earliest,
    enabled: preset === 'all',
  })
  const range = rangeFor(preset, anchor, settings.weekStartsOn, today, earliest.data ?? null)
  const window = range.first < addDays(today, -lookBack) ? range.first : addDays(today, -lookBack)
  const end = range.last < today ? range.last : today
  const ready = preset !== 'all' || earliest.isSuccess

  const found = useQuery({
    queryKey: ['blocks', 'stats', window, range.last],
    queryFn: () => blocks.listForStats(window, range.last),
    placeholderData: keepPreviousData,
    enabled: ready,
  })
  const amounts = progressWindow(window, range.last, settings.weekStartsOn)
  const progress = useQuery({
    queryKey: ['block_progress', 'stats', amounts.first, amounts.last],
    queryFn: () => blocks.listProgress(amounts.first, amounts.last),
    placeholderData: keepPreviousData,
    enabled: ready,
  })
  const entries = useQuery({
    queryKey: ['metric_entries', 'between', range.first, range.last],
    queryFn: () => metricEntries.between(range.first, range.last),
    placeholderData: keepPreviousData,
    enabled: ready,
  })

  const metricList = useQuery({ queryKey: ['metrics'], queryFn: metrics.list })
  const habitType = lists && habitTypeOf(lists.types)
  const all = useMemo<BlockStats[]>(() => {
    if (!found.data || !progress.data) return []
    const context = {
      today,
      weekStartsOn: settings.weekStartsOn,
      defaultDuration: settings.defaultDurationMinutes,
      progress: progress.data,
      habitType,
    }
    return joinParts(found.data.map((block) => statsOf(block, window, end, context)))
  }, [
    found.data,
    progress.data,
    today,
    settings.weekStartsOn,
    settings.defaultDurationMinutes,
    habitType,
    window,
    end,
  ])

  const error = found.error ?? progress.error ?? entries.error ?? metricList.error ?? listsError
  return {
    range,
    today,
    end,
    lists,
    all,
    blocks: found.data ?? [],
    progress: progress.data ?? [],
    entries: entries.data ?? [],
    metrics: metricList.data ?? [],
    weekStartsOn: settings.weekStartsOn,
    error,
    /** Nothing has arrived yet */
    loading: !found.data || !progress.data || !entries.data || !metricList.data || !lists,
    /** Newer numbers are on their way, and the old ones stay meanwhile */
    refreshing: found.isPlaceholderData || progress.isPlaceholderData || entries.isPlaceholderData,
  }
}

export type Stats = ReturnType<typeof useStats>

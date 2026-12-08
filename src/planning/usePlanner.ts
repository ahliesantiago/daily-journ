import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import type { TemplateLists } from '@/blocks/useTemplateLists'
import type { Planning } from '@/calendar/DailyView'
import { blocks, type Block } from '@/data/blocks'
import { defaultSettings } from '@/data/settings'
import { useSettings } from '@/data/useSettings'
import { offers, periodOf, progressText, type Offer } from './plan'
import { usePlacing } from './usePlacing'

/**
 * Putting blocks on a day: the blocks on offer, the one waiting to be placed, the ones ticked,
 * and what placing saves. `enabled` is off where nothing is planned, so nothing is fetched
 */
export function usePlanner(day: string, lists: TemplateLists | undefined, enabled = true) {
  const settings = useSettings().data ?? defaultSettings
  const placing = usePlacing(settings.defaultDurationMinutes)
  const [waiting, setWaiting] = useState<string | null>(null)
  const [ticked, setTicked] = useState<string[]>([])

  // The names of the default types can't change, so this finds the Habits type reliably
  const habits = lists?.types.find((type) => type.is_default && type.name === 'Habits')?.id
  const plannable = useQuery({
    queryKey: ['blocks', 'plannable', habits],
    queryFn: () => blocks.listPlannable(habits),
    enabled: enabled && lists !== undefined,
  })
  const onDay = useQuery({
    queryKey: ['blocks', 'day', day],
    queryFn: () => blocks.listForDay(day),
    enabled,
  })
  // Covers the week and the month, whichever a block counts by
  const week = periodOf({ period: 'week' } as Block, day, settings.weekStartsOn)
  const month = periodOf({ period: 'month' } as Block, day, settings.weekStartsOn)
  const first = week.first < month.first ? week.first : month.first
  const last = week.last > month.last ? week.last : month.last
  const added = useQuery({
    queryKey: ['blocks', 'added', first, last],
    queryFn: () => blocks.listAdded(first, last),
    enabled,
  })

  const available = offers(
    plannable.data ?? [],
    onDay.data ?? [],
    day,
    habits,
    settings.defaultDurationMinutes,
  )
  const picked = available.find((offer) => offer.block.id === waiting)

  useEffect(() => {
    if (!waiting) return
    const cancel = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setWaiting(null)
    }
    window.addEventListener('keydown', cancel)
    return () => window.removeEventListener('keydown', cancel)
  }, [waiting])

  function put(chosen: Offer[], startAt: string | null, usual = false) {
    setWaiting(null)
    const time = startAt ? startAt.slice(11, 16) : null
    if (chosen.length) placing.place(chosen, { day, time, ...(usual ? { usual } : {}) })
  }

  const planning: Planning = {
    placing: picked !== undefined,
    onPlace: (startAt) => picked && put([picked], startAt),
    onDropBlock: (id, startAt) =>
      put(
        available.filter((offer) => offer.block.id === id),
        startAt,
      ),
  }

  return {
    available,
    picked,
    waiting,
    ticked,
    planning,
    placing,
    error: plannable.isError ? plannable.error.message : '',
    cancel: () => setWaiting(null),
    progress: (block: Block) => progressText(block, added.data ?? [], day, settings.weekStartsOn),
    /** Picks the block to place, or lets go of it when it is already picked */
    pick: (offer: Offer) => setWaiting(waiting === offer.block.id ? null : offer.block.id),
    tick: (id: string) =>
      setTicked(ticked.includes(id) ? ticked.filter((item) => item !== id) : [...ticked, id]),
    /** Puts the ticked blocks on the day, without a time, to take their usual ones */
    addTicked: () => {
      put(
        available.filter((offer) => ticked.includes(offer.block.id)),
        null,
        true,
      )
      setTicked([])
    },
  }
}

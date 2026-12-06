import type { Block } from '@/data/blocks'
import type { MetricEntry } from '@/data/metrics'
import type { Metric } from '@/data/templates'

/** What a metric recorded, day by day */
export interface Point {
  day: string
  value: number
  note: string
}

export function seriesOf(metric: Metric, entries: MetricEntry[]): Point[] {
  return entries
    .filter((entry) => entry.metric_id === metric.id)
    .map((entry) => ({ day: entry.logged_on, value: Number(entry.value), note: entry.note }))
    .sort((a, b) => a.day.localeCompare(b.day))
}

export interface MetricFigures {
  count: number
  average: number | null
  lowest: number | null
  highest: number | null
  latest: Point | null
  /** For yes or no: how many days were a yes */
  yes: number
}

export function figuresOf(points: Point[]): MetricFigures {
  if (points.length === 0) {
    return { count: 0, average: null, lowest: null, highest: null, latest: null, yes: 0 }
  }
  const values = points.map((point) => point.value)
  return {
    count: points.length,
    average: values.reduce((sum, value) => sum + value, 0) / values.length,
    lowest: Math.min(...values),
    highest: Math.max(...values),
    latest: points.at(-1)!,
    yes: values.filter((value) => value === 1).length,
  }
}

/** A note left on a metric or a rating */
export interface Note {
  day: string
  /** What it was about: a metric or a block */
  about: string
  text: string
  /** How it was rated, such as "4 of 5" */
  score?: string
}

export function notesFrom(
  metrics: Metric[],
  entries: MetricEntry[],
  blocks: Block[],
  first: string,
  last: string,
): Note[] {
  const found: Note[] = []
  for (const entry of entries) {
    const metric = metrics.find((item) => item.id === entry.metric_id)
    if (metric && entry.note.trim()) {
      found.push({
        day: entry.logged_on,
        about: metric.name,
        text: entry.note,
        score:
          metric.kind === 'rating'
            ? `${Number(entry.value)} of ${metric.rating_max}`
            : metric.kind === 'yes_no'
              ? Number(entry.value) === 1
                ? 'Yes'
                : 'No'
              : `${Number(entry.value)}${metric.unit ? ` ${metric.unit}` : ''}`,
      })
    }
  }
  for (const block of blocks) {
    if (
      block.rating_note.trim() &&
      block.start_date &&
      block.start_date >= first &&
      block.start_date <= last
    ) {
      found.push({
        day: block.start_date,
        about: block.title,
        text: block.rating_note,
        score: block.rating ? `${block.rating} of ${block.rating_of}` : undefined,
      })
    }
    for (const row of block.occurrences ?? []) {
      const day = row.moved_to ?? row.occurs_on
      if (row.removed || !row.rating_note.trim() || day < first || day > last) continue
      found.push({
        day,
        about: block.title,
        text: row.rating_note,
        score: row.rating ? `${row.rating} of ${row.rating_of}` : undefined,
      })
    }
  }
  return found.sort((a, b) => b.day.localeCompare(a.day))
}

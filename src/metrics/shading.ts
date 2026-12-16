import type { MetricEntry } from '@/data/metrics'
import type { Metric } from '@/data/templates'
import { optionFor, optionsOf, type MetricOption } from './options'

/** The smallest and largest numbers recorded, to shade a number metric's days against */
export interface Spread {
  low: number
  high: number
}

export function spreadOf(entries: MetricEntry[]): Spread {
  const values = entries.map((entry) => Number(entry.value))
  return values.length === 0
    ? { low: 0, high: 0 }
    : { low: Math.min(...values), high: Math.max(...values) }
}

/**
 * How strongly a day's value is shaded, from 0.25 for the lowest to 1 for the highest. A "No" is
 * 0, shown as an outline instead of a fill
 */
export function strength(metric: Metric, value: number, spread: Spread) {
  const faintest = 0.25
  const share = (part: number, whole: number) =>
    whole <= 0 ? 1 : Math.min(1, Math.max(0, part / whole))
  if (metric.kind === 'yes_no') return value === 1 ? 1 : 0
  // A choice is told apart by its color, not by how strong it is
  if (metric.kind === 'choice') return 1
  if (metric.kind === 'rating') {
    const top = metric.rating_max ?? 5
    return faintest + (1 - faintest) * share(value - 1, top - 1)
  }
  return faintest + (1 - faintest) * share(value - spread.low, spread.high - spread.low)
}

const plain = (value: number) => Number(value.toFixed(1)).toLocaleString()

/** A day's value in words, such as "3 of 5", "8 glasses" or "Yes" */
export function describe(metric: Metric, value: number) {
  if (metric.kind === 'yes_no') return value === 1 ? 'Yes' : 'No'
  if (metric.kind === 'choice') {
    const option = optionFor(metric, value)
    return option && !option.removed ? option.label : 'Removed option'
  }
  if (metric.kind === 'rating') return `${value} of ${metric.rating_max}`
  return metric.unit ? `${plain(value)} ${metric.unit}` : plain(value)
}

/**
 * A few numbers for some days: how many were logged, out of how many when given, and their
 * average, how many were Yes, or the option chosen most
 */
export function summarize(metric: Metric, entries: MetricEntry[], outOf?: number) {
  const days =
    outOf === undefined
      ? `${entries.length} ${entries.length === 1 ? 'day' : 'days'} logged`
      : `${entries.length} of ${outOf} days`
  if (entries.length === 0) return days
  const values = entries.map((entry) => Number(entry.value))
  if (metric.kind === 'choice') {
    const top = tally(
      metric,
      entries.map((entry) => Number(entry.value)),
    )[0]
    return top ? `${days} · mostly ${top.option.label}` : days
  }
  if (metric.kind === 'yes_no')
    return `${days} · ${values.filter((value) => value === 1).length} yes`
  const average = values.reduce((sum, value) => sum + value, 0) / values.length
  return `${days} · average ${describe(metric, Number(average.toFixed(1)))}`
}

/**
 * How many days chose each option still offered, most first, then in the metric's order.
 * Days on a removed option count toward none
 */
export function tally(metric: Metric, values: number[]) {
  const counts: { option: MetricOption; days: number }[] = []
  for (const option of optionsOf(metric)) {
    if (option.removed) continue
    const days = values.filter((value) => value === option.id).length
    if (days > 0) counts.push({ option, days })
  }
  return counts.sort((first, second) => second.days - first.days)
}

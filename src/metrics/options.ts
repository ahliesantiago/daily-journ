import type { Metric } from '@/data/templates'
import { colorNames, type ColorName } from '@/templates/colors'

/** One answer a choice metric offers, such as a feeling. Its id is what a day records */
export interface MetricOption {
  id: number
  label: string
  color: ColorName
  /** No longer offered, though days that chose it keep it */
  removed?: boolean
}

const isOption = (value: unknown): value is MetricOption => {
  const option = value as MetricOption
  return (
    typeof option === 'object' &&
    option !== null &&
    Number.isInteger(option.id) &&
    typeof option.label === 'string' &&
    (colorNames as string[]).includes(option.color)
  )
}

/** Every option a choice metric has had, removed ones too */
export const optionsOf = (metric: Pick<Metric, 'options'>): MetricOption[] =>
  Array.isArray(metric.options) ? (metric.options as unknown[]).filter(isOption) : []

/** The options a day can still choose */
export const offeredOf = (metric: Pick<Metric, 'options'>) =>
  optionsOf(metric).filter((option) => !option.removed)

/** The option a day chose, removed or not; none for an id the metric never had */
export const optionFor = (metric: Pick<Metric, 'options'>, value: number) =>
  optionsOf(metric).find((option) => option.id === value)

/** An id no option has used, so a new one never takes a removed one's days */
export const nextId = (options: MetricOption[]) =>
  options.reduce((highest, option) => Math.max(highest, option.id), 0) + 1

/** The feelings a new choice starts with */
export const starterOptions: MetricOption[] = [
  { id: 1, label: 'Happy', color: 'amber' },
  { id: 2, label: 'Calm', color: 'green' },
  { id: 3, label: 'Sad', color: 'blue' },
]

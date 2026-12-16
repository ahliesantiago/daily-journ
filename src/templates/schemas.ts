import { z } from 'zod'
import { colorNames } from './colors'
import { iconNames } from './icons'

const name = z.string().trim().min(1, 'Enter a name').max(50, 'Use 50 characters or fewer')

export const coloredSchema = z.object({ name, color: z.enum(colorNames) })

export const typeSchema = z.object({
  name,
  description: z.string().trim().max(300, 'Use 300 characters or fewer'),
  /** Completes by itself once its schedule has passed, instead of being marked by hand */
  autoCompletes: z.boolean(),
})

export const nameSchema = z.object({ name })

const metricOption = z.object({
  id: z.number().int(),
  label: z.string().trim().min(1, 'Name every option').max(30, 'Use 30 characters or fewer'),
  color: z.enum(colorNames),
  removed: z.boolean().optional(),
})

export const metricSchema = z
  .object({
    name,
    kind: z.enum(['rating', 'number', 'yes_no', 'choice']),
    ratingMax: z.number().int().min(2, 'Use 2 to 10').max(10, 'Use 2 to 10'),
    unit: z.string().trim().max(20, 'Use 20 characters or fewer'),
    /** Empty means no icon */
    icon: z.enum(['', ...iconNames]),
    /** Empty means no color */
    color: z.enum(['', ...colorNames]),
    /** A choice's options, removed ones included. Other kinds have none */
    options: z.array(metricOption).max(40, 'Use 40 options or fewer'),
  })
  .superRefine(({ kind, options }, context) => {
    if (kind !== 'choice') return
    const offered = options.filter((option) => !option.removed)
    if (offered.length === 0) {
      context.addIssue({ code: 'custom', path: ['options'], message: 'Add at least one option' })
    }
    const names = offered.map((option) => option.label.toLowerCase())
    if (new Set(names).size !== names.length) {
      context.addIssue({
        code: 'custom',
        path: ['options'],
        message: 'Give each option its own name',
      })
    }
  })

export const scaleSchema = z.object({
  name,
  /** From worst to best */
  steps: z
    .array(z.string().trim().min(1, 'Fill in every step').max(20, 'Use 20 characters or fewer'))
    .min(2, 'Use 2 to 10 steps')
    .max(10, 'Use 2 to 10 steps'),
})

export type ScaleInput = z.output<typeof scaleSchema>
export type ColoredInput = z.output<typeof coloredSchema>
export type TypeInput = z.output<typeof typeSchema>
export type MetricInput = z.output<typeof metricSchema>

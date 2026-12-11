import { z } from 'zod'
import { countings, lastDayOfMonth, periods, units, weekdays } from './recurrence'

const empty = z.literal('').transform(() => null)
/** Leaving a field empty is fine. It becomes null */
const optional = <Schema extends z.ZodType>(schema: Schema) => z.union([empty, schema])

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date')
const time = z.string().regex(/^\d{2}:\d{2}$/, 'Enter a valid time')

const recurrenceSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('none') }),
  z.object({
    kind: z.literal('schedule'),
    every: z
      .number('Enter how often it repeats')
      .int('Use a whole number')
      .min(1, 'It must repeat at least every 1')
      .max(999, 'Use 999 or fewer'),
    unit: z.enum(units),
    weekdays: z.array(z.enum(weekdays)),
    monthDay: z
      .number()
      .int()
      .refine(
        (day) => day === lastDayOfMonth || (day >= 1 && day <= 31),
        'Choose a day of the month',
      ),
  }),
  z.object({
    kind: z.literal('per_period'),
    times: z
      .number('Enter how many times')
      .int('Use a whole number')
      .min(1, 'Use at least 1 time')
      .max(100, 'Use 100 times or fewer'),
    period: z.enum(periods),
    /** Over a week or month: once for each day it was done, or every time it was done */
    countsBy: z.enum(countings),
  }),
  z.object({
    kind: z.literal('general'),
    /** Null only for habits, which need no frequency */
    frequencyId: z.string().min(1, 'Choose how often it repeats').nullable(),
  }),
])

/** Two weeks, the longest a reminder can come before its block */
export const longestReminder = 14 * 24 * 60

/**
 * When a block reminds. A timed block reminds `before` minutes ahead, the default from
 * Settings when null, unless it is `off`. A block without a time reminds only at `at`
 */
const reminderSchema = z.object({
  off: z.boolean(),
  before: z
    .number('Enter how long before it reminds you')
    .int('Use a whole number')
    .min(0, 'Use 0 or more')
    .max(longestReminder, 'A reminder can come at most 2 weeks before')
    .nullable(),
  at: optional(time),
})

const completionSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('simple') }),
  z.object({
    kind: z.literal('goal'),
    amount: z
      .number('Enter the goal amount')
      .positive('The goal must be more than 0')
      .max(1000000, 'Use 1,000,000 or less'),
    unit: z
      .string()
      .trim()
      .min(1, 'Enter a unit, such as minutes')
      .max(20, 'Use 20 characters or fewer'),
  }),
])

export const blockSchema = z
  .object({
    title: z.string().trim().min(1, 'Enter a title').max(200, 'Use 200 characters or fewer'),
    typeId: z.string().min(1, 'Choose a type'),
    /** Only habits have one */
    habitDirection: optional(z.enum(['positive', 'negative'])),
    priorityId: optional(z.string()),
    startDate: optional(date),
    endDate: optional(date),
    startTime: optional(time),
    endTime: optional(time),
    description: z.string().trim().max(2000, 'Use 2000 characters or fewer'),
    /** Whether completing it asks how it went */
    askRating: z.boolean(),
    /** Null uses the default scale */
    ratingScaleId: z.string().nullable(),
    /** The name of an icon from the app's list. Null for none */
    icon: z.string().max(30).nullable(),
    tagIds: z.array(z.string()),
    categoryIds: z.array(z.string()).min(1, 'Choose at least one category'),
    /** The Goals & Projects items it works toward */
    goalIds: z.array(z.string()),
    recurrence: recurrenceSchema,
    /** The last day a recurring block repeats */
    repeatUntil: optional(date),
    completion: completionSchema,
    reminder: reminderSchema,
  })
  .superRefine(({ startDate, endDate, startTime, endTime, recurrence, repeatUntil }, context) => {
    const problem = (message: string) => context.addIssue({ code: 'custom', message })

    if (endDate && !startDate) return problem('Add a start date before an end date')
    if (endDate && startDate && endDate < startDate) {
      return problem('The end date is before the start date')
    }
    if (endTime && !startTime) return problem('Add a start time before an end time')
    // A postponed block keeps its times without a date, and they may cross midnight
    const sameDay = startDate && (!endDate || endDate === startDate)
    if (endTime && startTime && sameDay && endTime <= startTime) {
      return problem('A block must end after it starts. For overnight blocks, set an end date')
    }

    if (recurrence.kind === 'schedule') {
      if (recurrence.unit === 'week' && recurrence.weekdays.length === 0) {
        return problem('Choose at least one day of the week')
      }
      if (recurrence.unit === 'hour' && !startTime) {
        return problem('Set a start time for a block that repeats every hour')
      }
      if (!startDate) return problem('Set a start date for a block that repeats on a schedule')
    }
    if (repeatUntil && startDate && repeatUntil < startDate) {
      return problem('The block cannot stop repeating before its start date')
    }
  })

export type BlockInput = z.output<typeof blockSchema>

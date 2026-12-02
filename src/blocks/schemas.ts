import { z } from 'zod'

const empty = z.literal('').transform(() => null)
/** Leaving a field empty is fine. It becomes null */
const optional = <Schema extends z.ZodType>(schema: Schema) => z.union([empty, schema])

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date')
const time = z.string().regex(/^\d{2}:\d{2}$/, 'Enter a valid time')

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
    tagIds: z.array(z.string()),
    categoryIds: z.array(z.string()),
  })
  .superRefine(({ startDate, endDate, startTime, endTime }, context) => {
    const problem = (message: string) => context.addIssue({ code: 'custom', message })

    if (endDate && !startDate) return problem('Add a start date before an end date')
    if (endDate && startDate && endDate < startDate) {
      return problem('The end date is before the start date')
    }
    if (endTime && !startTime) return problem('Add a start time before an end time')
    const sameDay = !endDate || endDate === startDate
    if (endTime && startTime && sameDay && endTime <= startTime) {
      return problem('A block must end after it starts. For overnight blocks, set an end date')
    }
  })

export type BlockInput = z.output<typeof blockSchema>

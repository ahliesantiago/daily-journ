import { z } from 'zod'

const name = z.string().trim().min(1, 'Enter a name').max(50, 'Use 50 characters or fewer')

export const templateSchema = z.object({
  name,
  description: z.string().trim().max(300, 'Use 300 characters or fewer'),
  /** Empty means no group */
  group_id: z.string().transform((value) => value || null),
})

const empty = z.literal('').transform(() => null)

const timing = {
  start_time: z.union([empty, z.string().regex(/^\d{2}:\d{2}$/, 'Enter a valid time')]),
  duration_minutes: z.union([
    empty,
    z
      .string()
      .transform(Number)
      .pipe(
        z
          .number('Enter the length in minutes')
          .int('Use whole minutes')
          .min(5, 'Use at least 5 minutes')
          .max(1440, 'Use 1440 minutes (24 hours) or fewer'),
      ),
  ]),
}

/** An entry that adds an instance of a repeating block */
export const existingEntrySchema = z.object({
  block_id: z.string().min(1, 'Choose a block'),
  ...timing,
})

/** An entry that creates a block of its own */
export const newEntrySchema = z.object({
  title: z.string().trim().min(1, 'Enter a title').max(200, 'Use 200 characters or fewer'),
  type_id: z.string().min(1, 'Choose a type'),
  priority_id: z.string().transform((value) => value || null),
  description: z.string().trim().max(2000, 'Use 2000 characters or fewer'),
  tag_ids: z.array(z.string()),
  category_ids: z.array(z.string()),
  /** Empty means no icon */
  icon: z
    .string()
    .max(30)
    .transform((value) => value || null),
  ...timing,
})

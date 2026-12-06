import { useQueryClient } from '@tanstack/react-query'
import type { z } from 'zod'

/** Returns the parsed values, or throws the first problem as a message to show */
export function parse<Schema extends z.ZodType>(schema: Schema, values: unknown): z.output<Schema> {
  const result = schema.safeParse(values)
  if (!result.success) throw new Error(result.error.issues[0]?.message ?? 'Check the details')
  return result.data
}

/** Makes a change, then reloads the list it belongs to. The list's query key is its table name */
export function useChange<Args extends unknown[], Result = unknown>(
  table: string,
  change: (...args: Args) => Promise<Result>,
) {
  const queryClient = useQueryClient()
  return async (...args: Args) => {
    const result = await change(...args)
    await queryClient.invalidateQueries({ queryKey: [table] })
    return result
  }
}

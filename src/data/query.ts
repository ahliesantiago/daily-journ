import type { PostgrestError } from '@supabase/supabase-js'

/** Returns the data of a database response, or throws a message to show */
export function unwrap<T>({ data, error }: { data: T; error: PostgrestError | null }) {
  if (error) {
    if (error.code === '23505') throw new Error('That name is already in use')
    if (error.code === '23503') throw new Error("It's still in use, so it can't be deleted")
    throw new Error(error.message)
  }
  return data
}

export function unwrapList<T>(result: { data: T[] | null; error: PostgrestError | null }) {
  return unwrap(result) ?? []
}

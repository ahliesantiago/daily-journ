/** Titles match no matter the capitals or surrounding spaces */
export const titleKey = (title: string) => title.trim().toLowerCase()

/**
 * Picks titles of past blocks to suggest for what is being typed.
 * `history` is every past title, newest first. `hidden` holds the keys the user removed.
 * Titles that start with the text come first, then the most used, then the newest.
 */
export function suggestTitles(history: string[], hidden: string[], typed: string, limit = 6) {
  const typedKey = titleKey(typed)
  const removed = new Set(hidden)
  const seen = new Map<string, { title: string; uses: number; order: number }>()

  history.forEach((title, order) => {
    const key = titleKey(title)
    if (!key || removed.has(key)) return
    const entry = seen.get(key)
    // The first one seen is the newest, so its capitals are kept
    if (entry) entry.uses += 1
    else seen.set(key, { title: title.trim(), uses: 1, order })
  })

  return (
    [...seen.entries()]
      // What is already typed, to the letter, needs no suggestion
      .filter(([key]) => key.includes(typedKey) && key !== typedKey)
      .sort(([keyA, a], [keyB, b]) => {
        const startsA = Number(keyA.startsWith(typedKey))
        const startsB = Number(keyB.startsWith(typedKey))
        return startsB - startsA || b.uses - a.uses || a.order - b.order
      })
      .slice(0, limit)
      .map(([, entry]) => entry.title)
  )
}

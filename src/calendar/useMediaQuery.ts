import { useEffect, useState } from 'react'

/** Whether the screen matches, kept up to date */
export function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(() => matchMedia(query).matches)

  useEffect(() => {
    const media = matchMedia(query)
    const update = () => setMatches(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [query])

  return matches
}

/** Matches where the sidebar replaces the bottom navigation */
export const wideScreen = '(min-width: 48rem)'

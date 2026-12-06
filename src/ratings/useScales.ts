import { useQuery } from '@tanstack/react-query'
import { ratingScales } from '@/data/templates'

export function useScales() {
  return useQuery({ queryKey: ['rating_scales'], queryFn: ratingScales.list })
}

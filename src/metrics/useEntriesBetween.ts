import { useQuery } from '@tanstack/react-query'
import { metricEntries } from '@/data/metrics'

/** Every metric's values between two days. Saving any value refreshes it */
export const useEntriesBetween = (first: string, last: string) =>
  useQuery({
    queryKey: ['metric_entries', 'between', first, last],
    queryFn: () => metricEntries.between(first, last),
  })

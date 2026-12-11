/** How long before a timed block its reminder comes, in minutes */

export const presetLeads = [0, 5, 10, 15, 30, 60, 1440] as const

export const leadUnits = [
  { value: 'minutes', label: 'Minutes', minutes: 1 },
  { value: 'hours', label: 'Hours', minutes: 60 },
  { value: 'days', label: 'Days', minutes: 1440 },
] as const

export type LeadUnit = (typeof leadUnits)[number]['value']

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`

/** Such as "At the start", "10 min before" or "2 hours before" */
export function describeLead(minutes: number) {
  if (minutes === 0) return 'At the start'
  if (minutes % 1440 === 0) return `${plural(minutes / 1440, 'day')} before`
  if (minutes % 60 === 0) return `${plural(minutes / 60, 'hour')} before`
  return `${minutes} min before`
}

/** A lead time as an amount of the largest unit that fits it whole */
export function splitLead(minutes: number): { amount: number; unit: LeadUnit } {
  if (minutes > 0 && minutes % 1440 === 0) return { amount: minutes / 1440, unit: 'days' }
  if (minutes > 0 && minutes % 60 === 0) return { amount: minutes / 60, unit: 'hours' }
  return { amount: minutes, unit: 'minutes' }
}

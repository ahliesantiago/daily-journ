export const percent = (share: number) => `${Math.round(share * 100)}%`

/** Such as 2 h 5 m */
export function duration(minutes: number) {
  if (minutes < 1) return '0 m'
  const hours = Math.floor(minutes / 60)
  const rest = Math.round(minutes % 60)
  return [hours ? `${hours} h` : '', rest ? `${rest} m` : ''].filter(Boolean).join(' ')
}

export const times = (count: number) => `${count} ${count === 1 ? 'time' : 'times'}`

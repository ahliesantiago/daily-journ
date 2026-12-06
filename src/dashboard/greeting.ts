const timely = (hour: number) => {
  if (hour >= 5 && hour < 12) return 'Good morning'
  if (hour >= 12 && hour < 18) return 'Good afternoon'
  return 'Good evening'
}

const general = ['Welcome', 'Welcome back', 'Good day', 'Hello', 'Hi there']

/**
 * A greeting for the Dashboard: half the time one for the time of day, otherwise a general
 * one. `pick` is a random number from 0 up to 1
 */
export function greeting(name: string | undefined, now: Date, pick: number) {
  const words =
    pick < 0.5 ? timely(now.getHours()) : general[Math.floor((pick - 0.5) * 2 * general.length)]!
  return name ? `${words}, ${name}` : words
}

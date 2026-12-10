/** The palette for tags and categories. Keep in step with `template_color` in the database */
export const colors = {
  red: 'bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-100',
  orange: 'bg-orange-100 text-orange-900 dark:bg-orange-950 dark:text-orange-100',
  amber: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-100',
  green: 'bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-100',
  teal: 'bg-teal-100 text-teal-900 dark:bg-teal-950 dark:text-teal-100',
  blue: 'bg-blue-100 text-blue-900 dark:bg-blue-950 dark:text-blue-100',
  violet: 'bg-violet-100 text-violet-900 dark:bg-violet-950 dark:text-violet-100',
  pink: 'bg-pink-100 text-pink-900 dark:bg-pink-950 dark:text-pink-100',
  gray: 'bg-gray-200 text-gray-900 dark:bg-gray-800 dark:text-gray-100',
  // Near white, with a thin outline so it shows against white cards
  light:
    'bg-white text-gray-900 ring-1 ring-gray-300 ring-inset dark:bg-gray-100 dark:text-gray-900 dark:ring-gray-400',
} as const

export type ColorName = keyof typeof colors

export const colorNames = Object.keys(colors) as [ColorName, ...ColorName[]]

/** Falls back to gray for a color this version of the app doesn't know */
export function colorClass(color: string) {
  return color in colors ? colors[color as ColorName] : colors.gray
}

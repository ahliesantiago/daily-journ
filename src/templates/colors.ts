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

/** Lighter than `colors`, for a whole card such as a metric's */
export const tints: Record<ColorName, string> = {
  red: 'border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/40',
  orange: 'border-orange-200 bg-orange-50 dark:border-orange-900 dark:bg-orange-950/40',
  amber: 'border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/40',
  green: 'border-green-200 bg-green-50 dark:border-green-900 dark:bg-green-950/40',
  teal: 'border-teal-200 bg-teal-50 dark:border-teal-900 dark:bg-teal-950/40',
  blue: 'border-blue-200 bg-blue-50 dark:border-blue-900 dark:bg-blue-950/40',
  violet: 'border-violet-200 bg-violet-50 dark:border-violet-900 dark:bg-violet-950/40',
  pink: 'border-pink-200 bg-pink-50 dark:border-pink-900 dark:bg-pink-950/40',
  gray: 'border-gray-300 bg-gray-50 dark:border-gray-700 dark:bg-gray-900/60',
  light: 'bg-white dark:bg-gray-100 dark:text-gray-900',
}

/** Stronger than `colors`, for a thin strip such as under a category's tab */
export const swatches: Record<ColorName, string> = {
  red: 'bg-red-400',
  orange: 'bg-orange-400',
  amber: 'bg-amber-400',
  green: 'bg-green-500',
  teal: 'bg-teal-500',
  blue: 'bg-blue-400',
  violet: 'bg-violet-400',
  pink: 'bg-pink-400',
  gray: 'bg-gray-400',
  light: 'bg-white ring-1 ring-gray-300 ring-inset',
}

/** The same colors as `swatches`, as CSS values for charts. Near white is a light gray there */
export const swatchFills: Record<ColorName, string> = {
  red: 'var(--color-red-400)',
  orange: 'var(--color-orange-400)',
  amber: 'var(--color-amber-400)',
  green: 'var(--color-green-500)',
  teal: 'var(--color-teal-500)',
  blue: 'var(--color-blue-400)',
  violet: 'var(--color-violet-400)',
  pink: 'var(--color-pink-400)',
  gray: 'var(--color-gray-400)',
  light: 'var(--color-gray-200)',
}

/** A card's tint, or none for no color or one this version doesn't know */
export function tintClass(color: string | null | undefined) {
  return color && color in tints ? tints[color as ColorName] : undefined
}

export type ColorName = keyof typeof colors

export const colorNames = Object.keys(colors) as [ColorName, ...ColorName[]]

/** Falls back to gray for a color this version of the app doesn't know */
export function colorClass(color: string) {
  return color in colors ? colors[color as ColorName] : colors.gray
}

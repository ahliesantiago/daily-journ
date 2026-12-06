/** The colors a journal note can have. The names are what the database stores */
export const noteColors = {
  yellow: {
    label: 'Yellow',
    note: 'bg-yellow-100 dark:bg-yellow-900/40',
    dot: 'bg-yellow-300 dark:bg-yellow-700',
  },
  pink: {
    label: 'Pink',
    note: 'bg-pink-100 dark:bg-pink-900/40',
    dot: 'bg-pink-300 dark:bg-pink-700',
  },
  blue: { label: 'Blue', note: 'bg-sky-100 dark:bg-sky-900/40', dot: 'bg-sky-300 dark:bg-sky-700' },
  green: {
    label: 'Green',
    note: 'bg-green-100 dark:bg-green-900/40',
    dot: 'bg-green-300 dark:bg-green-700',
  },
  violet: {
    label: 'Violet',
    note: 'bg-violet-100 dark:bg-violet-900/40',
    dot: 'bg-violet-300 dark:bg-violet-700',
  },
  orange: {
    label: 'Orange',
    note: 'bg-orange-100 dark:bg-orange-900/40',
    dot: 'bg-orange-300 dark:bg-orange-700',
  },
}

export type NoteColor = keyof typeof noteColors

export const noteColor = (name: string) => noteColors[name as NoteColor] ?? noteColors.yellow

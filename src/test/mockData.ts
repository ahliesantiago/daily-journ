import { vi } from 'vitest'

/** Stands in for `src/data/account`, so tests run without a database */
export const account = {
  watchSession: vi.fn(),
  isSetupComplete: vi.fn(),
  createAccount: vi.fn(),
  signIn: vi.fn(),
  signOut: vi.fn(),
  requestPasswordReset: vi.fn(),
  setPassword: vi.fn(),
  verifyPassword: vi.fn(),
  changeEmail: vi.fn(),
  getProfile: vi.fn(),
  saveProfile: vi.fn(),
}

export const database = {
  isConfigured: true,
  getSupabase: () => {
    const channel = { on: () => channel, subscribe: () => channel }
    return { channel: () => channel, removeChannel: () => {} }
  },
}

const table = () => ({ list: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn() })

/** Stands in for `src/data/templates` */
export const templatesData = {
  tags: { ...table(), add: vi.fn() },
  categories: table(),
  types: table(),
  priorities: {
    list: vi.fn(),
    create: vi.fn(),
    rename: vi.fn(),
    reorder: vi.fn(),
    remove: vi.fn(),
  },
  metrics: table(),
  frequencies: { list: vi.fn(), create: vi.fn(), rename: vi.fn(), remove: vi.fn() },
  ratingScales: table(),
}

/** Stands in for `src/data/blocks` */
export const blocksData = {
  ...table(),
  listForDay: vi.fn(),
  listForRange: vi.fn(),
  listFloating: vi.fn(),
  listForStats: vi.fn(),
  earliest: vi.fn(),
  removeDay: vi.fn(),
  setCategories: vi.fn(),
  listDated: vi.fn(),
  listOverdue: vi.fn(),
  listForGoals: vi.fn(),
  linkGoal: vi.fn(),
  unlinkGoal: vi.fn(),
  setGoals: vi.fn(),
  versions: vi.fn(),
  hasRecords: vi.fn(),
  recordsBefore: vi.fn(),
  clearBefore: vi.fn(),
  removeHabit: vi.fn(),
  clearDays: vi.fn(),
  detachDay: vi.fn(),
  patch: vi.fn(),
  saveOccurrence: vi.fn(),
  changeSeries: vi.fn(),
  get: vi.fn(),
  listSubBlocks: vi.fn(),
  directory: vi.fn(),
  removeTree: vi.fn(),
  archive: vi.fn(),
  splitSeries: vi.fn(),
  shiftSeries: vi.fn(),
  listPlannable: vi.fn(),
  addInstance: vi.fn(),
  removeInstance: vi.fn(),
  listByIds: vi.fn(),
  listByType: vi.fn(),
  listProgress: vi.fn(),
  addProgress: vi.fn(),
  setProgress: vi.fn(),
}

export const relationsData = { list: vi.fn(), add: vi.fn(), remove: vi.fn() }

/** Stands in for `src/data/settings` */
export const settingsData = {
  getSettings: vi.fn(),
  saveSettings: vi.fn(),
  fallbackDuration: 30,
  defaultSettings: {
    defaultDurationMinutes: 30,
    themeColor: 'blue',
    completedDisplay: 'gray_out',
    skippedDisplay: 'cross_out',
    cancelledDisplay: 'gray_out',
    subblocksCollapsed: true,
    weekStartsOn: 'monday',
    metricsView: 'carousel',
    groupOrder: {},
    matrixImportant: null,
    matrixUrgentDays: 2,
    hiddenCategoryIds: [],
  },
}

/** What the settings hold before anything is changed */
export const testSettings = {
  defaultDurationMinutes: 30,
  themeColor: 'blue',
  completedDisplay: 'gray_out',
  skippedDisplay: 'cross_out',
  cancelledDisplay: 'gray_out',
  subblocksCollapsed: true,
  weekStartsOn: 'monday',
  metricsView: 'carousel',
  groupOrder: {},
  matrixImportant: null,
  matrixUrgentDays: 2,
  // The tests' category lists have Health
  defaultCategoryId: 'health',
  reminderMinutes: 10,
  snoozeMinutes: 10,
  hiddenCategoryIds: [] as string[],
}

/** Stands in for `src/data/suggestions` */
export const suggestionsData = {
  listTitles: vi.fn(),
  listHidden: vi.fn(),
  hideTitle: vi.fn(),
}

/** Stands in for `src/data/schedules` */
export const schedulesData = {
  focusGroups: { list: vi.fn(), create: vi.fn(), rename: vi.fn(), remove: vi.fn() },
  schedules: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    addEntry: vi.fn(),
    updateEntry: vi.fn(),
    removeEntry: vi.fn(),
  },
}

/** Stands in for `src/data/metrics` */
export const metricsData = {
  metricEntries: { listForDay: vi.fn(), between: vi.fn(), save: vi.fn(), remove: vi.fn() },
}

/** Stands in for `src/data/journal` */
export const journalData = {
  journalEntries: {
    get: vi.fn(),
    latest: vi.fn(),
    between: vi.fn(),
    save: vi.fn(),
    remove: vi.fn(),
  },
}

/** Stands in for `src/data/goals` */
export const goalsData = {
  goals: { list: vi.fn(), titles: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn() },
  checklist: { list: vi.fn(), add: vi.fn(), update: vi.fn(), remove: vi.fn() },
}

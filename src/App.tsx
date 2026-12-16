import { lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import { AuthGate } from '@/auth/AuthGate'
import { ResetPasswordPage } from '@/auth/ResetPasswordPage'
import { AppLayout } from '@/layout/AppLayout'
import { PwaGate } from '@/pwa/PwaGate'
import { ThemeProvider } from '@/theme/ThemeProvider'

// These are downloaded when first opened, so the app starts faster
const BlocksPage = lazy(async () => ({ default: (await import('@/blocks/BlocksPage')).BlocksPage }))
const CalendarPage = lazy(async () => ({
  default: (await import('@/calendar/CalendarPage')).CalendarPage,
}))
const HabitsPage = lazy(async () => ({
  default: (await import('@/habits/HabitsPage')).HabitsPage,
}))
const GoalsPage = lazy(async () => ({ default: (await import('@/goals/GoalsPage')).GoalsPage }))
const GoalPage = lazy(async () => ({ default: (await import('@/goals/GoalPage')).GoalPage }))
const DashboardPage = lazy(async () => ({
  default: (await import('@/pages/DashboardPage')).DashboardPage,
}))
const StatisticsPage = lazy(async () => ({
  default: (await import('@/stats/StatisticsPage')).StatisticsPage,
}))
const JournalPage = lazy(async () => ({
  default: (await import('@/journal/JournalPage')).JournalPage,
}))
const MetricsPage = lazy(async () => ({
  default: (await import('@/metrics/MetricsPage')).MetricsPage,
}))
const SettingsPage = lazy(async () => ({
  default: (await import('@/pages/SettingsPage')).SettingsPage,
}))
const TemplatesPage = lazy(async () => ({
  default: (await import('@/templates/TemplatesPage')).TemplatesPage,
}))
const TemplateSectionPage = lazy(async () => ({
  default: (await import('@/templates/TemplatesPage')).TemplateSectionPage,
}))

export function App() {
  return (
    <ThemeProvider>
      <PwaGate>
        <AuthGate>
          <Routes>
            <Route element={<AppLayout />}>
              <Route index element={<DashboardPage />} />
              <Route path="journal" element={<JournalPage />} />
              <Route path="metrics" element={<MetricsPage />} />
              <Route path="statistics" element={<StatisticsPage />} />
              <Route path="blocks" element={<BlocksPage />} />
              <Route path="calendar" element={<CalendarPage />} />
              <Route path="habits" element={<HabitsPage />} />
              <Route path="goals">
                <Route index element={<GoalsPage />} />
                <Route path=":id" element={<GoalPage />} />
              </Route>
              <Route path="templates">
                <Route index element={<TemplatesPage />} />
                <Route path=":section" element={<TemplateSectionPage />} />
              </Route>
              <Route path="settings" element={<SettingsPage />} />
              <Route path="reset-password" element={<ResetPasswordPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </AuthGate>
      </PwaGate>
    </ThemeProvider>
  )
}

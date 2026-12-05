import { lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import { AuthGate } from '@/auth/AuthGate'
import { ResetPasswordPage } from '@/auth/ResetPasswordPage'
import { AppLayout } from '@/layout/AppLayout'
import { DashboardPage } from '@/pages/DashboardPage'
import { Page } from '@/pages/Page'
import { journal } from '@/pages/pages'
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
const PlanningPage = lazy(async () => ({
  default: (await import('@/planning/PlanningPage')).PlanningPage,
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

const emptyPages = [journal]

export function App() {
  return (
    <ThemeProvider>
      <PwaGate>
        <AuthGate>
          <Routes>
            <Route element={<AppLayout />}>
              <Route index element={<DashboardPage />} />
              {emptyPages.map((page) => (
                <Route key={page.path} path={page.path} element={<Page page={page} />} />
              ))}
              <Route path="blocks" element={<BlocksPage />} />
              <Route path="calendar" element={<CalendarPage />} />
              <Route path="planning" element={<PlanningPage />} />
              <Route path="habits" element={<HabitsPage />} />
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

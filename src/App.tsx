import { Navigate, Route, Routes } from 'react-router'
import { AuthGate } from '@/auth/AuthGate'
import { ResetPasswordPage } from '@/auth/ResetPasswordPage'
import { BlocksPage } from '@/blocks/BlocksPage'
import { CalendarPage } from '@/calendar/CalendarPage'
import { AppLayout } from '@/layout/AppLayout'
import { DashboardPage } from '@/pages/DashboardPage'
import { Page } from '@/pages/Page'
import { journal } from '@/pages/pages'
import { SettingsPage } from '@/pages/SettingsPage'
import { PlanningPage } from '@/planning/PlanningPage'
import { TemplateSectionPage, TemplatesPage } from '@/templates/TemplatesPage'
import { ThemeProvider } from '@/theme/ThemeProvider'

const emptyPages = [journal]

export function App() {
  return (
    <ThemeProvider>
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
    </ThemeProvider>
  )
}

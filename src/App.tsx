import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth/AuthProvider'
import { ProtectedRoute } from './auth/ProtectedRoute'
import { LoginPage } from './pages/Login'
import { DashboardShell } from './pages/DashboardShell'
import { ComingSoon } from './pages/ComingSoon'
import { Spinner } from './components/FullPageMessage'
import { TABS } from './pages/tabs'
import { useApplyTextSize } from './lib/useApplyTextSize'
import { useApplyTheme } from './lib/useTheme'

// MapLibre is most of the bundle; load it after sign-in, not on the login page.
const OverviewPage = lazy(() =>
  import('./pages/Overview').then((m) => ({ default: m.OverviewPage })),
)
const RoadsPage = lazy(() => import('./pages/Roads').then((m) => ({ default: m.RoadsPage })))
const CentersPage = lazy(() => import('./pages/Centers').then((m) => ({ default: m.CentersPage })))
const LogPage = lazy(() => import('./pages/Log').then((m) => ({ default: m.LogPage })))
const HelpPage = lazy(() => import('./pages/Help').then((m) => ({ default: m.HelpPage })))
const AlertsPage = lazy(() => import('./pages/Alerts').then((m) => ({ default: m.AlertsPage })))
const ReportPage = lazy(() => import('./pages/Report').then((m) => ({ default: m.ReportPage })))
const SettingsPage = lazy(() => import('./pages/Settings').then((m) => ({ default: m.SettingsPage })))

/** Preferences that act on the whole document (Text size), on every page including sign-in. */
function PreferenceEffects() {
  useApplyTextSize()
  useApplyTheme()
  return null
}

export default function App() {
  return (
    <BrowserRouter>
      <PreferenceEffects />
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <DashboardShell />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="overview" replace />} />
            <Route
              path="overview"
              element={
                <Suspense fallback={<TabLoading label="Loading map…" />}>
                  <OverviewPage />
                </Suspense>
              }
            />
            <Route
              path="help"
              element={
                <Suspense fallback={<TabLoading label="Loading help requests…" />}>
                  <HelpPage />
                </Suspense>
              }
            />
            <Route
              path="roads"
              element={
                <Suspense fallback={<TabLoading label="Loading roads…" />}>
                  <RoadsPage />
                </Suspense>
              }
            />
            <Route
              path="centers"
              element={
                <Suspense fallback={<TabLoading label="Loading centers…" />}>
                  <CentersPage />
                </Suspense>
              }
            />
            <Route
              path="log"
              element={
                <Suspense fallback={<TabLoading label="Loading the audit log…" />}>
                  <LogPage />
                </Suspense>
              }
            />
            <Route
              path="alerts"
              element={
                <Suspense fallback={<TabLoading label="Loading the active disaster…" />}>
                  <AlertsPage />
                </Suspense>
              }
            />
            <Route
              path="report"
              element={
                <Suspense fallback={<TabLoading label="Loading the report…" />}>
                  <ReportPage />
                </Suspense>
              }
            />
            <Route
              path="settings"
              element={
                <Suspense fallback={<TabLoading label="Loading settings…" />}>
                  <SettingsPage />
                </Suspense>
              }
            />
            {TABS.filter((tab) => !['overview', 'help', 'roads', 'centers', 'log', 'report', 'alerts'].includes(tab.path)).map((tab) => (
              <Route key={tab.path} path={tab.path} element={<ComingSoon title={tab.label} />} />
            ))}
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}

function TabLoading({ label }: { label: string }) {
  return (
    <div className="m-auto flex items-center gap-3 text-ink-muted" role="status">
      <Spinner className="h-5 w-5" />
      {label}
    </div>
  )
}

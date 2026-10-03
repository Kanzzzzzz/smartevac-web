import { useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/authContext'
import { Spinner } from '../components/FullPageMessage'
import { NavRail } from '../components/NavRail'
import { ToastStack } from '../components/Toasts'
import { TopBar } from '../components/TopBar'
import { Button } from '../components/ui/Button'
import { HelpRequestsProvider } from '../lib/HelpRequestsProvider'
import { LiveProvider } from '../lib/LiveProvider'
import { isOpenHelp } from '../lib/helpRequests'
import { useHelpRequests } from '../lib/helpRequestsContext'
import { useActiveFireCount } from '../lib/useActiveFireCount'
import { fireToast, helpToast, useArrivalAlerts } from '../lib/useArrivalAlerts'
import { useDisasterState } from '../lib/useDisasterState'
import { SETTINGS_TAB, TABS, type ShellContext } from './tabs'

export function DashboardShell() {
  const { profile } = useAuth()
  const ready = profile.status === 'ready'
  return (
    <LiveProvider enabled={ready}>
      <HelpRequestsProvider enabled={ready}>
        <ShellLayout />
      </HelpRequestsProvider>
    </LiveProvider>
  )
}

/**
 * The rail (64px reserved, expands as an overlay), then one 56px top bar and
 * the page below it. The rail comes first in the DOM, so Tab reaches it first.
 */
function ShellLayout() {
  const { session, profile, reloadProfile, signOut } = useAuth()
  const [signingOut, setSigningOut] = useState(false)
  const ready = profile.status === 'ready'
  const disaster = useDisasterState(ready)
  const { requests, newCount, onArrivals } = useHelpRequests()
  // A new list from the help poller is new data too. Noted during render
  // (React's "adjust state when a prop changes" pattern), not in an effect.
  const [seenRequests, setSeenRequests] = useState(requests)
  const [helpAt, setHelpAt] = useState<Date | null>(null)
  if (requests !== seenRequests) {
    setSeenRequests(requests)
    if (requests) setHelpAt(new Date())
  }
  const lastRefresh = [disaster.loadedAt, helpAt].filter((d): d is Date => d !== null).sort((a, b) => b.getTime() - a.getTime())[0] ?? null
  const alerts = useArrivalAlerts()
  const { push, keepHelp } = alerts
  // Arrivals: help requests from residents, and fires another admin placed.
  useEffect(() => onArrivals((arrived) => push(arrived.map(helpToast))), [onArrivals, push])
  useEffect(() => {
    if (requests) keepHelp(new Set(requests.filter((r) => isOpenHelp(r.status)).map((r) => r.request_id)))
  }, [requests, keepHelp])
  const fires = useActiveFireCount(ready, session?.user.id ?? null, (markers) => push(markers.map(fireToast)))

  // The tab title counts what is waiting: new help requests, plus fire toasts
  // not yet dismissed or viewed. "(2) SmartEvac · Help".
  const location = useLocation()
  const pageLabel = [...TABS, SETTINGS_TAB].find((t) => location.pathname.startsWith(`/${t.path}`))?.label ?? 'Command center'
  const waiting = (ready ? newCount : 0) + alerts.toasts.filter((t) => t.kind === 'fire').length
  useEffect(() => {
    document.title = `${waiting > 0 ? `(${waiting}) ` : ''}SmartEvac · ${pageLabel}`
  }, [waiting, pageLabel])
  useEffect(
    () => () => {
      document.title = 'SmartEvac Command Center'
    },
    [],
  )

  async function handleSignOut() {
    setSigningOut(true)
    await signOut()
    // On success the session clears and ProtectedRoute redirects to /login.
    setSigningOut(false)
  }

  const account = ready
    ? { name: profile.profile.admin_name, role: profile.profile.role }
    : { note: profile.status === 'loading' ? 'Loading profile…' : (session?.user.email ?? '') }

  return (
    <div data-print="flow" className="relative h-dvh bg-canvas">
      <NavRail newHelp={ready ? newCount : 0} disaster={ready ? disaster.state : null} />

      {/* left-16 is the rail's 4rem: the only space the page gives it. */}
      <div data-print="flow" className="absolute inset-y-0 left-16 right-0 flex flex-col">
        <TopBar
          ready={ready}
          disaster={disaster}
          lastRefresh={lastRefresh}
          fires={fires}
          account={account}
          onSignOut={() => void handleSignOut()}
          signingOut={signingOut}
        />

        <main data-print="flow" className="relative flex min-h-0 flex-1 flex-col">
          {ready ? (
            <Outlet context={{ lastRefresh } satisfies ShellContext} />
          ) : profile.status === 'loading' || profile.status === 'none' ? (
            <div className="m-auto flex items-center gap-3 text-ink-muted" role="status">
              <Spinner className="h-5 w-5" />
              Loading your admin profile…
            </div>
          ) : (
            <div className="m-auto max-w-md rounded-panel border border-line bg-surface p-6">
              <h1 className="text-lg font-semibold text-ink">
                {profile.status === 'missing' ? 'No admin profile for this account' : 'Couldn’t load your admin profile'}
              </h1>
              <p className="mt-2 text-ink">
                {profile.status === 'missing'
                  ? `You are signed in as ${session?.user.email ?? 'this user'}, but there is no admin_profiles row for this account, so the command center stays locked. Ask the system administrator to add one.`
                  : `${profile.message} Check the connection, then try again.`}
              </p>
              {profile.status === 'error' && (
                <Button variant="primary" size="md" className="mt-4" onClick={reloadProfile}>
                  Try again
                </Button>
              )}
            </div>
          )}
        </main>
      </div>
      <ToastStack toasts={alerts.toasts} onDismiss={alerts.dismiss} onDismissAll={alerts.dismissAll} />
    </div>
  )
}

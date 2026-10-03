import { useEffect, useId, useState, type FormEvent, type ReactNode } from 'react'
import { useOutletContext } from 'react-router-dom'
import { Check, Copy, LogOut, Minus, MonitorSmartphone, RefreshCw, RotateCcw, Volume2, Wifi, WifiOff } from 'lucide-react'
import { useAuth } from '../auth/authContext'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { FeedbackBanner } from '../components/FeedbackBanner'
import { Button } from '../components/ui/Button'
import { Page, PageHeader } from '../components/ui/PageHeader'
import { RelativeTime } from '../components/ui/RelativeTime'
import { RadioChoice, SettingRow, Switch } from '../components/ui/SettingControls'
import { ErrorState, RetryBanner, Skeleton } from '../components/ui/States'
import { playChime, unlockAudio } from '../lib/chime'
import { diagnosticsText, hostOnly } from '../lib/diagnostics'
import { useLive, useLiveRefresh } from '../lib/liveContext'
import { allows, PERMISSIONS, policyDifferences, ROLE_LABELS, ROLES } from '../lib/permissions'
import { supabase } from '../lib/supabaseClient'
import { loadLedgerMeta, useBrowserOnline, type LedgerMeta } from '../lib/systemStatus'
import type { Feedback } from '../lib/useAdminAction'
import { preferenceStore, usePreference } from '../lib/usePreference'
import { hasArcgisKey } from '../lib/satelliteImagery'
import { useResolvedTheme } from '../lib/useTheme'
import { useTimeFormat } from '../lib/useTimeFormat'
import type { ShellContext } from './tabs'

/** A settings section: a flat panel with a heading, and the "this device" tag where it applies. */
function Section({ id, title, deviceOnly = false, description, children }: { id: string; title: string; deviceOnly?: boolean; description?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className="scroll-mt-6 rounded-panel border border-line bg-surface">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-6 py-4">
        <div className="min-w-0 flex-1">
          <h2 id={`${id}-heading`} className="text-lg font-semibold text-ink">
            {title}
          </h2>
          {description && <p className="mt-1 text-sm text-ink-muted">{description}</p>}
        </div>
        {deviceOnly && (
          <span className="inline-flex h-6 shrink-0 items-center gap-1 rounded-control border border-line-strong px-2 text-xs font-semibold text-ink">
            <MonitorSmartphone aria-hidden="true" className="h-4 w-4" strokeWidth={2} />
            Saved on this device only
          </span>
        )}
      </header>
      <div className="divide-y divide-line px-6 py-4">{children}</div>
    </section>
  )
}

/**
 * Preferences for this device, the signed-in account, the system's state and
 * who may do what. Every control here has a real effect; preferences go
 * through usePreference (localStorage, validated, synced across tabs).
 */
export function SettingsPage() {
  return (
    <Page width="narrow">
      <PageHeader
        title="Settings"
        description="Preferences for this device, your account, the system’s state, and who may do what."
      />
      <Appearance />
      <AlertsAndSound />
      <Display />
      <MapSettings />
      <ResetPreferences />
      <Account />
      <SystemStatus />
      <RolesAndPermissions />
    </Page>
  )
}

function Appearance() {
  const [theme, setTheme] = usePreference('theme')
  const resolved = useResolvedTheme()
  return (
    <Section id="appearance" title="Appearance" deviceOnly>
      <RadioChoice
        legend="Theme"
        description={
          theme === 'system'
            ? `Following this computer’s setting: ${resolved === 'dark' ? 'dark' : 'light'} now.`
            : 'Light unless you choose otherwise, even on a computer set to dark. The map has its own style (Map, below). Printed reports are always white.'
        }
        value={theme}
        onChange={setTheme}
        options={[
          { value: 'light', label: 'Light' },
          { value: 'dark', label: 'Dark' },
          { value: 'system', label: 'System', hint: 'Follows this computer' },
        ]}
      />
    </Section>
  )
}

function AlertsAndSound() {
  const [sound, setSound] = usePreference('soundAlerts')
  const [sample, setSample] = useState<string | null>(null)
  const labelId = useId()

  function toggle(next: boolean) {
    setSound(next)
    // A click: the moment browsers allow audio. Turning sound on plays the sample, as before.
    if (next) {
      unlockAudio()
      playChime()
    }
  }

  function playSample() {
    unlockAudio()
    setSample(playChime() ? 'Played the chime.' : 'A chime played less than 10 seconds ago. Try again in a moment.')
  }

  return (
    <Section
      id="alerts"
      title="Alerts and sound"
      deviceOnly
      description="New help requests, and fire markers other admins place, always show a notice at the bottom right and count in the browser tab’s title."
    >
      <SettingRow
        label="Sound alerts"
        labelId={labelId}
        description="A short chime when one of those notices appears. At most one chime every 10 seconds. Off by default; turning it on plays the sample."
      >
        <Switch checked={sound} onChange={toggle} labelledBy={labelId} />
      </SettingRow>
      <SettingRow label="Sample" description={<span aria-live="polite">{sample ?? 'Hear what the chime sounds like. Uses the same 10-second limit.'}</span>}>
        <Button icon={Volume2} size="md" onClick={playSample}>
          Play sample
        </Button>
      </SettingRow>
    </Section>
  )
}

function Display() {
  const [textSize, setTextSize] = usePreference('textSize')
  const [timeDisplay, setTimeDisplay] = usePreference('timeDisplay')
  const [clock, setClock] = usePreference('clock')
  const fmt = useTimeFormat()
  // An example ten minutes ago, in both forms, so each choice shows what it does.
  const [example] = useState(() => new Date(Date.now() - 10 * 60_000).toISOString())
  return (
    <Section id="display" title="Display" deviceOnly>
      <RadioChoice
        legend="Text size"
        description="Scales all text and spacing in the command center."
        value={textSize}
        onChange={setTextSize}
        options={[
          { value: 'standard', label: 'Standard' },
          { value: 'large', label: 'Large' },
          { value: 'xlarge', label: 'Extra large' },
        ]}
      />
      <RadioChoice
        legend="Time display"
        description="How times read on every page."
        value={timeDisplay}
        onChange={setTimeDisplay}
        options={[
          { value: 'relative', label: 'Relative', hint: '“10 min ago”, exact time on hover' },
          { value: 'exact', label: 'Exact time only', hint: `“${fmt.exact(example)}”` },
        ]}
      />
      <RadioChoice
        legend="Clock"
        description="Times are Janiuay time on every computer."
        value={clock}
        onChange={setClock}
        options={[
          { value: '12h', label: '12-hour', hint: '3:42 PM' },
          { value: '24h', label: '24-hour', hint: '15:42' },
        ]}
      />
    </Section>
  )
}

function MapSettings() {
  const [mapStyle, setMapStyle] = usePreference('mapStyle')
  const [showOutside, setShowOutside] = usePreference('showOutsideShelters')
  const [mapStart, setMapStart] = usePreference('mapStart')
  const [lastView] = usePreference('mapLastView')
  const labelId = useId()
  return (
    <Section id="map" title="Map" deviceOnly>
      <RadioChoice
        legend="Map style"
        description="Separate from the app theme. Also on the map’s toolbar. Roads, shelters, fires and help requests keep their shapes on every style."
        value={mapStyle}
        onChange={setMapStyle}
        options={[
          { value: 'standard', label: 'Standard', hint: 'Light street map' },
          { value: 'night', label: 'Night', hint: 'Blue-grey, bright labels' },
          { value: 'satellite', label: 'Satellite', hint: hasArcgisKey() ? 'Esri World Imagery' : 'Sentinel-2 imagery, 10 m' },
        ]}
      />
      <SettingRow
        label="Show shelters outside Poblacion"
        labelId={labelId}
        description="Whether the Overview map opens with them shown. The map’s own toggle still changes it for the visit."
      >
        <Switch checked={showOutside} onChange={setShowOutside} labelledBy={labelId} />
      </SettingRow>
      <RadioChoice
        legend="Start view"
        description={
          lastView
            ? `Last position saved: ${lastView.lat.toFixed(4)}, ${lastView.lng.toFixed(4)} at zoom ${lastView.zoom.toFixed(1)}.`
            : 'No position saved yet: until the map has moved once, it opens at Poblacion.'
        }
        value={mapStart}
        onChange={setMapStart}
        options={[
          { value: 'poblacion', label: 'Poblacion' },
          { value: 'last', label: 'Last position' },
        ]}
      />
    </Section>
  )
}

function ResetPreferences() {
  const [confirming, setConfirming] = useState(false)
  const [done, setDone] = useState(false)
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-panel border border-dashed border-line-strong px-6 py-4">
      <p className="min-w-0 flex-1 basis-64 text-sm text-ink" aria-live="polite">
        {done
          ? 'Preferences on this device are back to the defaults.'
          : 'Light theme, sound off, standard text, relative times, 12-hour clock, standard map at Poblacion without outside shelters.'}
      </p>
      <Button icon={RotateCcw} size="md" onClick={() => setConfirming(true)}>
        Reset preferences…
      </Button>
      <ConfirmDialog
        open={confirming}
        title="Reset preferences on this device?"
        description="Appearance, Alerts and sound, Display and Map go back to their defaults, and the saved map position is forgotten. Other devices and your account are not affected."
        confirmLabel="Reset preferences"
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          preferenceStore.reset()
          setConfirming(false)
          setDone(true)
        }}
      />
    </div>
  )
}

function Account() {
  const { session, profile } = useAuth()
  const ready = profile.status === 'ready' ? profile.profile : null
  const [confirmingSignOut, setConfirmingSignOut] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [signOutError, setSignOutError] = useState<string | null>(null)

  async function signOutEverywhere() {
    setSigningOut(true)
    setSignOutError(null)
    const { error } = await supabase.auth.signOut({ scope: 'global' })
    // On success the session ends and the app returns to the sign-in page.
    if (error) {
      setSignOutError(`Could not sign out everywhere: ${error.message}. Check the connection, then try again.`)
      setSigningOut(false)
      setConfirmingSignOut(false)
    }
  }

  return (
    <Section id="account" title="Account" description="Your admin profile, read-only. A system administrator changes names and roles.">
      <dl className="grid grid-cols-1 gap-x-6 gap-y-3 pb-4 sm:grid-cols-2">
        <Field label="Name">{ready?.admin_name ?? <Skeleton className="h-5 w-32" />}</Field>
        <Field label="Role">{ready ? <span className="capitalize">{ready.role.replace('_', ' ')}</span> : <Skeleton className="h-5 w-24" />}</Field>
        <Field label="Email">{session?.user.email ?? '—'}</Field>
        <Field label="Last sign-in">{session?.user.last_sign_in_at ? <RelativeTime iso={session.user.last_sign_in_at} /> : '—'}</Field>
      </dl>
      <ChangePassword />
      <SettingRow label="Sign out on all devices" description="Ends every session of this account, including this one. Use it if a device was lost or shared.">
        <Button icon={LogOut} size="md" onClick={() => setConfirmingSignOut(true)}>
          Sign out on all devices…
        </Button>
      </SettingRow>
      {signOutError && (
        <div className="pt-4">
          <FeedbackBanner feedback={{ type: 'error', message: signOutError }} onDismiss={() => setSignOutError(null)} />
        </div>
      )}
      <ConfirmDialog
        open={confirmingSignOut}
        title="Sign out on all devices?"
        description="Every computer and phone signed in to this account, this one included, will need to sign in again."
        confirmLabel="Sign out everywhere"
        pendingLabel="Signing out…"
        busy={signingOut}
        onCancel={() => setConfirmingSignOut(false)}
        onConfirm={() => void signOutEverywhere()}
      />
    </Section>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-ink-muted">{label}</dt>
      <dd className="mt-1 break-words text-base text-ink">{children}</dd>
    </div>
  )
}

/** Plain words for the server's password errors. */
function passwordError(message: string, code?: string): string {
  if (code === 'same_password' || /different from the old password/i.test(message)) return 'That is already your password. Choose a different one.'
  if (code === 'weak_password' || /password should|at least \d+ characters|weak/i.test(message)) return `The server refused this password: ${message}`
  if (code === 'reauthentication_needed' || /reauthenticat/i.test(message)) return 'For security, sign out and sign in again, then change the password.'
  return `Could not change the password: ${message}`
}

/**
 * New password, twice, through the signed-in session. The values live only
 * in this form's state: never logged, never stored, cleared after a change.
 */
function ChangePassword() {
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [pending, setPending] = useState(false)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const id = useId()

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!password || !confirm) return setFeedback({ type: 'error', message: 'Enter the new password in both fields.' })
    if (password !== confirm) return setFeedback({ type: 'error', message: 'The two passwords don’t match.' })
    setPending(true)
    setFeedback(null)
    const { error } = await supabase.auth.updateUser({ password })
    setPending(false)
    if (error) {
      setFeedback({ type: 'error', message: passwordError(error.message, (error as { code?: string }).code) })
      return
    }
    setPassword('')
    setConfirm('')
    setFeedback({ type: 'success', message: 'Password changed. Use it the next time you sign in.' })
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-3 py-4" aria-labelledby={`${id}-title`} noValidate>
      <p id={`${id}-title`} className="text-base font-semibold text-ink">
        Change password
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-new`} className="text-sm font-semibold text-ink">
            New password
          </label>
          <input
            id={`${id}-new`}
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 block h-10 w-full rounded-control border border-line-strong bg-surface px-3 text-base text-ink"
          />
        </div>
        <div>
          <label htmlFor={`${id}-confirm`} className="text-sm font-semibold text-ink">
            New password again
          </label>
          <input
            id={`${id}-confirm`}
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className="mt-1 block h-10 w-full rounded-control border border-line-strong bg-surface px-3 text-base text-ink"
          />
        </div>
      </div>
      {feedback && <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />}
      <div>
        <Button type="submit" size="md" pending={pending} pendingLabel="Changing…">
          Change password
        </Button>
      </div>
    </form>
  )
}

function SystemStatus() {
  const { connected } = useLive()
  const { lastRefresh } = useOutletContext<ShellContext>()
  const online = useBrowserOnline()
  const { profile } = useAuth()
  const [ledger, setLedger] = useState<LedgerMeta | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [token, setToken] = useState(0)
  const [loading, setLoading] = useState(true)
  const [copied, setCopied] = useState<Feedback | null>(null)
  const host = hostOnly(import.meta.env.VITE_SUPABASE_URL)

  useEffect(() => {
    let cancelled = false
    loadLedgerMeta()
      .then((next) => {
        if (cancelled) return
        setLedger(next)
        setError(null)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [token])

  useLiveRefresh(async () => {
    try {
      setLedger(await loadLedgerMeta())
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  })

  function retry() {
    setLoading(true)
    setToken((n) => n + 1)
  }

  const text = () =>
    diagnosticsText({
      generatedAt: new Date(),
      build: __APP_BUILD__,
      supabaseUrl: import.meta.env.VITE_SUPABASE_URL,
      liveConnected: connected,
      lastRefresh,
      ledgerVersion: ledger?.currentVersion ?? null,
      graphVersion: ledger?.graphVersion ?? null,
      browserOnline: online,
      role: profile.status === 'ready' ? profile.profile.role : null,
      preferences: { ...preferenceStore.all() },
      userAgent: navigator.userAgent,
    })

  async function copy() {
    try {
      await navigator.clipboard.writeText(text())
      setCopied({ type: 'success', message: 'Diagnostics copied. They contain no keys, tokens, names or emails.' })
    } catch {
      setCopied({ type: 'error', message: 'The browser blocked copying. Open “What is copied” below and copy the text by hand.' })
    }
  }

  return (
    <Section id="status" title="System status" description="Read-only. Useful when something looks out of date.">
      {error &&
        (ledger === null ? (
          <div className="pb-4">
            <ErrorState title="Couldn't read the ledger" detail={error} onRetry={retry} retrying={loading} />
          </div>
        ) : (
          <div className="pb-4">
            <RetryBanner message={`Couldn’t refresh: ${error}. Showing what loaded earlier.`} onRetry={retry} retrying={loading} />
          </div>
        ))}
      <dl className="grid grid-cols-1 gap-x-6 gap-y-3 pb-4 sm:grid-cols-2">
        <Field label="Live channel">
          <span className="inline-flex items-center gap-2">
            {connected ? <Wifi aria-hidden="true" className="h-4 w-4 text-status-open" strokeWidth={2.25} /> : <RefreshCw aria-hidden="true" className="h-4 w-4 text-status-full" strokeWidth={2.25} />}
            {connected ? 'Connected' : 'Reconnecting, checking every 10 seconds'}
          </span>
        </Field>
        <Field label="Last refresh">{lastRefresh ? <RelativeTime iso={lastRefresh.toISOString()} /> : 'Not yet'}</Field>
        <Field label="Ledger version">
          {ledger ? <span className="tabular-nums">{ledger.currentVersion.toLocaleString('en-PH')}</span> : !error && <Skeleton className="h-5 w-16" />}
        </Field>
        <Field label="Graph version">{ledger ? <span className="break-all font-mono text-sm">{ledger.graphVersion}</span> : !error && <Skeleton className="h-5 w-40" />}</Field>
        <Field label="Browser">
          <span className="inline-flex items-center gap-2">
            {online ? <Wifi aria-hidden="true" className="h-4 w-4 text-status-open" strokeWidth={2.25} /> : <WifiOff aria-hidden="true" className="h-4 w-4 text-status-blocked" strokeWidth={2.25} />}
            {online ? 'Online' : 'Offline'}
          </span>
        </Field>
        <Field label="Web build">
          <span className="font-mono text-sm">{__APP_BUILD__}</span>
        </Field>
        <Field label="Supabase host">
          <span className="break-all font-mono text-sm">{host}</span>
        </Field>
      </dl>
      <div className="flex flex-col gap-3 pt-4">
        <div className="flex flex-wrap items-center gap-3">
          <Button icon={Copy} size="md" onClick={() => void copy()}>
            Copy diagnostics
          </Button>
          <span className="text-sm text-ink-muted">Plain text, with no keys, tokens, names or emails.</span>
        </div>
        {copied && <FeedbackBanner feedback={copied} onDismiss={() => setCopied(null)} />}
        <details className="rounded-control border border-line">
          <summary className="cursor-pointer px-3 py-2 text-sm font-semibold text-ink">What is copied</summary>
          <pre className="overflow-x-auto whitespace-pre-wrap break-all border-t border-line px-3 py-2 font-mono text-xs text-ink">{text()}</pre>
        </details>
      </div>
    </Section>
  )
}

function RolesAndPermissions() {
  const { profile } = useAuth()
  const role = profile.status === 'ready' ? profile.profile.role : null
  const differences = policyDifferences()
  return (
    <Section
      id="roles"
      title="Roles and permissions"
      description="What each role may do, as the database enforces it today (read from its functions and policies). Read-only."
    >
      <div className="overflow-x-auto pb-4">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Actions each admin role may perform{role ? `. Your role is ${role.replace('_', ' ')}.` : ''}</caption>
          <thead>
            <tr className="border-b border-line text-xs font-semibold text-ink-muted">
              <th scope="col" className="py-2 pr-3">
                Action
              </th>
              {ROLES.map((r) => (
                <th key={r} scope="col" className={`px-2 py-2 text-center ${r === role ? 'rounded-t-control bg-sunken text-ink' : ''}`}>
                  {ROLE_LABELS[r]}
                  {r === role && <span className="block text-xs font-bold text-ink">You</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {PERMISSIONS.map((row) => (
              <tr key={row.enforcedBy}>
                <th scope="row" className="py-2 pr-3 font-normal">
                  <span className="text-ink">{row.action}</span>
                  <span className="block font-mono text-xs text-ink-muted">
                    {row.kind === 'policy' ? `policy “${row.enforcedBy}”` : `${row.enforcedBy}()`}
                  </span>
                </th>
                {ROLES.map((r) => {
                  const ok = allows(row, r)
                  return (
                    <td key={r} className={`px-2 py-2 text-center ${r === role ? 'bg-sunken' : ''}`}>
                      <span className="inline-flex items-center gap-1 text-ink">
                        {ok ? <Check aria-hidden="true" className="h-4 w-4" strokeWidth={2.5} /> : <Minus aria-hidden="true" className="h-4 w-4 text-ink-muted" strokeWidth={2.5} />}
                        <span className={ok ? 'font-semibold' : 'text-ink-muted'}>{ok ? 'Yes' : 'No'}</span>
                      </span>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="pt-4 text-sm text-ink">
        <p className="font-semibold">Compared with the intended policy</p>
        {differences.length === 0 ? (
          <p className="mt-1 text-ink-muted">No differences.</p>
        ) : (
          <ul className="mt-1 list-disc pl-6">
            {differences.map((d) => (
              <li key={d.enforcedBy}>
                {d.action}: {d.who === 'admin' ? 'any admin may' : 'only commanders may'} today; the intended policy is{' '}
                {d.intended === 'commander' ? 'commanders only' : 'any admin'} (<span className="font-mono text-xs">{d.enforcedBy}()</span>).
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-xs text-ink-muted">
          Signed in without an admin profile, none of these are allowed. Residents use the phone app and need no account.
        </p>
      </div>
    </Section>
  )
}

import { Link } from 'react-router-dom'
import { CircleCheck, Flame, LogOut } from 'lucide-react'
import { HAZARD_ICON_PATHS, hazardLabel, isHazard, levelStyle } from '../lib/disaster'
import { useHelpRequests } from '../lib/helpRequestsContext'
import type { DisasterStateValue } from '../lib/useDisasterState'
import { LiveIndicator } from './LiveIndicator'
import { StatusBadge } from './StatusBadge'
import { Button } from './ui/Button'
import { RelativeTime } from './ui/RelativeTime'
import { Skeleton } from './ui/States'

/** When data last arrived from the server (the shell works it out). */
function Freshness({ at }: { at: Date | null }) {
  if (!at) return <span className="whitespace-nowrap text-sm text-ink-muted">Connecting…</span>
  return (
    <span className="whitespace-nowrap text-sm text-ink-muted">
      Updated <RelativeTime iso={at.toISOString()} />
    </span>
  )
}

/** The SOS hexagon the map uses for a help request. */
export function SosIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={`shrink-0 ${className}`}>
      <path d="M12 1.4 21.2 6.7v10.6L12 22.6 2.8 17.3V6.7z" className="fill-status-help stroke-surface" strokeWidth="1.5" strokeLinejoin="round" />
      <text x="12" y="12.6" textAnchor="middle" dominantBaseline="middle" fontSize="8.6" fontWeight="700" className="fill-on-status" fontFamily="sans-serif">
        SOS
      </text>
    </svg>
  )
}

const CHIP = 'inline-flex h-8 shrink-0 items-center gap-2 whitespace-nowrap rounded-control border border-line-strong bg-surface px-3 text-sm font-semibold text-ink hover:bg-sunken'

/**
 * Tier 1 in one line: the active hazard and level, calm when there is none
 * (no tint), tinted only at Warning and Evacuate. Then a chip for each thing
 * waiting on staff, shown only above zero, linking to where it is handled.
 */
function Situation({ disaster, fires }: { disaster: DisasterStateValue; fires: number | null }) {
  const { newCount } = useHelpRequests()
  const { state, error, retrying, retry } = disaster

  let summary
  if (state === null) {
    summary = error ? (
      <span role="alert" className="flex min-w-0 items-center gap-2 text-sm text-ink">
        <span className="truncate">Couldn&rsquo;t load the active alert.</span>
        <Button size="sm" variant="quiet" onClick={retry} pending={retrying} pendingLabel="Trying again…">
          Try again
        </Button>
      </span>
    ) : (
      <span role="status" className="flex items-center">
        <span className="sr-only">Loading the active alert…</span>
        <Skeleton className="h-6 w-64" />
      </span>
    )
  } else if (state.hazard === 'none') {
    summary = (
      <Link to="/alerts" className="flex shrink-0 items-center gap-2 rounded-control px-2 py-1 hover:bg-sunken">
        <CircleCheck aria-hidden="true" className="h-5 w-5 text-ink-muted" strokeWidth={2} />
        <span className="font-semibold text-ink">No active alert</span>
      </Link>
    )
  } else {
    const tone =
      state.level === 'evacuate' ? 'bg-status-blocked-bg' : state.level === 'warning' ? 'bg-status-full-bg' : 'hover:bg-sunken'
    summary = (
      <Link
        to="/alerts"
        title={state.message ?? undefined}
        className={`flex min-w-0 items-center gap-3 rounded-control px-3 py-1 ${tone}`}
        aria-label={`Active alert: ${hazardLabel(state.hazard)}, ${levelStyle(state.level).label}${state.message ? `. ${state.message}` : ''}. Open Alerts.`}
      >
        {isHazard(state.hazard) && (
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6 shrink-0 text-ink" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d={HAZARD_ICON_PATHS[state.hazard]} />
          </svg>
        )}
        <span className="shrink-0 text-lg font-bold text-ink">{hazardLabel(state.hazard)}</span>
        <span className="shrink-0">
          <StatusBadge style={levelStyle(state.level)} />
        </span>
        {state.message && <span className="min-w-0 truncate text-sm text-ink">{state.message}</span>}
        {state.activatedAt && (
          <span className="situation-optional shrink-0 whitespace-nowrap text-xs text-ink-muted">
            Set <RelativeTime iso={state.activatedAt} />
          </span>
        )}
      </Link>
    )
  }

  return (
    // `situation` is a size container: when it is narrow (large text on a
    // laptop), the chips drop to "2 new" / "1 fire" and keep the rest for
    // screen readers (index.css). Never clipped, never overlapping.
    <section aria-label="Situation" className="situation flex min-w-0 flex-1 items-center justify-center gap-3">
      {summary}
      {newCount > 0 && (
        <Link to="/help" className={CHIP}>
          <SosIcon />
          <span>
            <span className="tabular-nums">{newCount}</span> new<span className="chip-more"> help {newCount === 1 ? 'request' : 'requests'}</span>
          </span>
        </Link>
      )}
      {fires !== null && fires > 0 && (
        <Link to="/alerts" className={CHIP}>
          <Flame aria-hidden="true" className="h-5 w-5 text-status-blocked" strokeWidth={2.25} />
          <span>
            <span className="tabular-nums">{fires}</span> {fires === 1 ? 'fire' : 'fires'}
            <span className="chip-more"> active</span>
          </span>
        </Link>
      )}
    </section>
  )
}

/**
 * The one bar above every page (56px): connection and freshness on the
 * left, the situation and what waits on staff in the middle, the signed-in
 * admin on the right.
 */
export function TopBar({
  ready,
  disaster,
  lastRefresh,
  fires,
  account,
  onSignOut,
  signingOut,
}: {
  ready: boolean
  disaster: DisasterStateValue
  /** The latest data from the server: the situation, or a help-request change. */
  lastRefresh: Date | null
  fires: number | null
  /** The signed-in admin, or a line about the profile while it is not ready. */
  account: { name: string; role: string } | { note: string }
  onSignOut: () => void
  signingOut: boolean
}) {
  return (
    <header data-print="hide" className="flex h-14 shrink-0 items-center gap-4 border-b border-line bg-surface px-4">
      <div className="flex shrink-0 items-center gap-3">
        {ready && (
          <>
            <LiveIndicator />
            <Freshness at={lastRefresh} />
          </>
        )}
      </div>

      {ready ? <Situation disaster={disaster} fires={fires} /> : <div className="flex-1" />}

      <div className="flex shrink-0 items-center gap-3">
        <div className="text-right" aria-live="polite">
          {'name' in account ? (
            <>
              <p className="whitespace-nowrap font-semibold leading-5 text-ink">{account.name}</p>
              <p className="text-xs capitalize text-ink-muted">{account.role}</p>
            </>
          ) : (
            <p className="text-sm text-ink-muted">{account.note}</p>
          )}
        </div>
        <Button icon={LogOut} onClick={onSignOut} pending={signingOut} pendingLabel="Signing out…">
          Sign out
        </Button>
      </div>
    </header>
  )
}

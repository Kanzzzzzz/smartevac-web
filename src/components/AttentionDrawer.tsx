import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { Flame, PanelRightClose, PanelRightOpen, X } from 'lucide-react'
import { CENTER_STATUSES, STATUS_STYLES, statusStyle } from '../lib/centerStatus'
import type { CenterProps } from '../lib/geojson'
import { ageLabel, HELP_STATUS_STYLES, HELP_STATUSES, helpActionsFor, helpTagLabel, type HelpRequest, type HelpStatus } from '../lib/helpRequests'
import { incidentLabel, type IncidentMarker } from '../lib/incidents'
import { ROAD_STATUS_STYLES } from '../lib/roadStatus'
import type { StatusStyle } from '../lib/statusIcon'
import type { useFireMarkerActions } from '../lib/useFireMarkerActions'
import { useNow } from '../lib/useNow'
import { useTimeFormat } from '../lib/useTimeFormat'
import { RecentActivity } from './RecentActivity'
import { StatusBadge } from './StatusBadge'
import { StatusIcon } from './StatusIcon'
import { SosIcon } from './TopBar'
import { Button } from './ui/Button'
import { Skeleton } from './ui/States'
import { DataBar, Ring, SegmentedBar } from './ui/Visualizers'

const CLOSURES = ['blocked', 'flooded', 'damaged'] as const

/** "Waiting 12 min", from the same clock as every other relative time. */
function waitingLabel(iso: string, now: Date): string {
  const age = ageLabel(iso, now)
  return age === 'just now' ? 'Waiting under a minute' : `Waiting ${age.replace(/ ago$/, '')}`
}

function Section({ title, count, children }: { title: string; count?: number | null; children: ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3 border-b border-line px-4 py-4 last:border-b-0">
      <h3 id={id} className="flex items-baseline gap-2 text-base font-semibold text-ink">
        {title}
        {count != null && <span className="text-sm font-normal tabular-nums text-ink-muted">({count})</span>}
      </h3>
      {children}
    </section>
  )
}

/** An icon, a word and a number: the row every visualizer here is read by. */
function KeyRow({ style, label, value }: { style: StatusStyle; label?: string; value: number }) {
  return (
    <li className="flex h-6 items-center gap-2 text-sm">
      <StatusIcon style={style} size={18} />
      <span className="text-ink">{label ?? style.label}</span>
      <span className="ml-auto font-semibold tabular-nums text-ink">{value.toLocaleString()}</span>
    </li>
  )
}

export interface AttentionDrawerProps {
  /** Focus map: tab and drawer are hidden entirely (but stay mounted). */
  concealed?: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Every help request the dashboard holds (null until the first load). */
  help: HelpRequest[] | null
  /** Requests still "new", longest-waiting first. */
  newHelp: HelpRequest[] | null
  helpBusyKey: string | null
  onHelpAction: (request: HelpRequest, next: HelpStatus) => void
  fires: IncidentMarker[] | null
  fireActions: ReturnType<typeof useFireMarkerActions>
  isCommander: boolean
  /** The shelters drawn on the map (null until the map data loads). */
  shelters: CenterProps[] | null
  hiddenNonShelters: number
  roadCounts: Record<string, number> | null
  totalSegments: number | null
}

/**
 * The right-hand "Needs attention" drawer over the map, and the slim tab
 * that opens it. The tab is always visible and carries the counts; the
 * drawer opens on click (not hover), closes with its button or Esc, and is
 * inert while closed. It slides with transform and opacity only.
 */
export function AttentionDrawer(props: AttentionDrawerProps) {
  const { concealed = false, open, onOpenChange, newHelp, fires } = props
  const panelId = useId()
  const tabRef = useRef<HTMLButtonElement>(null)
  const motion = 'transition-overlay duration-200 ease-out motion-reduce:transition-none'

  function close() {
    onOpenChange(false)
    tabRef.current?.focus()
  }
  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      event.stopPropagation()
      close()
    }
  }

  const helpCount = newHelp?.length ?? null
  const fireCount = fires?.length ?? null
  const spokenCounts = `${helpCount ?? 'loading'} new help ${helpCount === 1 ? 'request' : 'requests'}, ${fireCount ?? 'loading'} active ${fireCount === 1 ? 'fire' : 'fires'}`

  return (
    <>
      <button
        ref={tabRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={`${open ? 'Hide' : 'Show'} needs attention: ${spokenCounts}`}
        onClick={() => onOpenChange(!open)}
        className={`pointer-events-auto absolute right-3 top-28 z-20 ${concealed ? 'hidden' : 'flex'} w-12 flex-col items-center gap-2 rounded-panel border border-line-strong bg-surface py-2 text-ink shadow-raised hover:bg-sunken ${motion} ${
          open ? '-translate-x-drawer' : 'translate-x-0'
        }`}
      >
        {open ? <PanelRightClose aria-hidden="true" className="h-5 w-5" /> : <PanelRightOpen aria-hidden="true" className="h-5 w-5" />}
        <span className="flex flex-col items-center text-sm font-bold tabular-nums">
          <SosIcon />
          {helpCount ?? '–'}
        </span>
        <span className="flex flex-col items-center text-sm font-bold tabular-nums">
          <Flame aria-hidden="true" className="h-5 w-5 text-status-blocked" strokeWidth={2.25} />
          {fireCount ?? '–'}
        </span>
      </button>

      <aside
        id={panelId}
        aria-label="Needs attention"
        inert={!open}
        onKeyDown={onKeyDown}
        className={`absolute bottom-3 right-3 top-3 z-20 ${concealed ? 'hidden' : 'flex'} w-drawer flex-col rounded-panel border border-line bg-surface shadow-raised ${motion} ${
          open ? 'pointer-events-auto translate-x-0 opacity-100' : 'pointer-events-none translate-x-full opacity-0'
        }`}
      >
        <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-line pl-4 pr-2">
          <h2 className="text-lg font-semibold text-ink">Needs attention</h2>
          <Button square variant="quiet" icon={X} aria-label="Close needs attention" onClick={close} />
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <DrawerBody {...props} />
        </div>
      </aside>
    </>
  )
}

function DrawerBody({
  help,
  newHelp,
  helpBusyKey,
  onHelpAction,
  fires,
  fireActions,
  isCommander,
  shelters,
  hiddenNonShelters,
  roadCounts,
  totalSegments,
}: AttentionDrawerProps) {
  const now = useNow()
  const fmt = useTimeFormat()
  return (
    <>
      <Section title="New help requests" count={newHelp?.length}>
        {newHelp === null ? (
          <CardSkeletons />
        ) : newHelp.length === 0 ? (
          <p className="text-sm text-ink-muted">No new help requests.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {newHelp.map((request) => {
              const busy = helpBusyKey === `help:${request.request_id}`
              return (
                <li key={request.request_id} aria-busy={busy} className="rounded-control border border-line p-3">
                  <p className="flex items-center gap-2">
                    <SosIcon />
                    <span className="font-semibold text-ink">{helpTagLabel(request.tag)}</span>
                    <time
                      dateTime={request.receivedAt}
                      title={fmt.full(request.receivedAt)}
                      className="ml-auto text-sm font-semibold tabular-nums text-ink"
                    >
                      {waitingLabel(request.receivedAt, now)}
                    </time>
                  </p>
                  <p className={`mt-1 line-clamp-2 text-sm ${request.note ? 'text-ink' : 'italic text-ink-muted'}`}>{request.note ?? 'No note.'}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {helpActionsFor(request.status).map((a, i) => (
                      <Button
                        key={a.status}
                        variant={i === 0 ? 'primary' : 'secondary'}
                        onClick={() => onHelpAction(request, a.status)}
                        disabled={helpBusyKey !== null}
                        pending={busy}
                        pendingLabel="Saving…"
                      >
                        {a.label}
                      </Button>
                    ))}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </Section>

      <Section title="Active fires" count={fires?.length}>
        {fires === null ? (
          <CardSkeletons />
        ) : fires.length === 0 ? (
          <p className="text-sm text-ink-muted">No active fire markers.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {fires.map((m) => (
              <li key={m.marker_id} className="rounded-control border border-line p-3">
                <p className="flex items-center gap-2 font-semibold text-ink">
                  <Flame aria-hidden="true" className="h-4 w-4 shrink-0 text-status-blocked" strokeWidth={2.25} />
                  {incidentLabel(m, fmt.clock)}
                </p>
                <p className={`mt-1 line-clamp-2 text-sm ${m.note ? 'text-ink' : 'italic text-ink-muted'}`}>{m.note ?? 'No note.'}</p>
                <p className="mt-1 text-xs text-ink-muted">Marked by {m.createdByName ?? 'an unknown admin'}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {isCommander && (
                    <Button
                      onClick={() => fireActions.notify(m)}
                      disabled={fireActions.busyKey !== null}
                      pending={fireActions.busyKey === `incident-push:${m.marker_id}`}
                      pendingLabel="Sending…"
                      aria-label={`Notify phones: ${incidentLabel(m, fmt.clock)}`}
                    >
                      Notify phones…
                    </Button>
                  )}
                  <Button
                    onClick={() => fireActions.clear(m)}
                    disabled={fireActions.busyKey !== null}
                    pending={fireActions.busyKey === `incident:${m.marker_id}`}
                    pendingLabel="Clearing…"
                    aria-label={`Clear fire marker: ${incidentLabel(m, fmt.clock)}`}
                  >
                    Clear
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Shelter capacity">
        {shelters === null ? <VisualSkeleton rows={4} /> : <ShelterCapacity shelters={shelters} hiddenNonShelters={hiddenNonShelters} />}
      </Section>

      <Section title="Road closures">
        {roadCounts === null || totalSegments === null ? (
          <VisualSkeleton rows={3} />
        ) : (
          <RoadClosures counts={roadCounts} total={totalSegments} />
        )}
      </Section>

      <Section title="Help requests by status">
        {help === null ? <VisualSkeleton rows={5} /> : <HelpByStatus help={help} />}
      </Section>

      <Section title="Recent activity">
        <RecentActivity />
      </Section>
    </>
  )
}

function ShelterCapacity({ shelters, hiddenNonShelters }: { shelters: CenterProps[]; hiddenNonShelters: number }) {
  const sheltered = shelters.reduce((n, s) => n + s.current_occupancy, 0)
  const capacity = shelters.reduce((n, s) => n + s.max_capacity, 0)
  const byStatus = Object.fromEntries(CENTER_STATUSES.map((s) => [s, shelters.filter((c) => c.status === s).length]))
  return (
    <>
      <div className="flex items-center gap-3">
        <Ring value={sheltered} max={capacity} label="Shelter capacity in use" size={56} />
        <p className="text-sm text-ink-muted">
          <span className="text-2xl font-bold tabular-nums text-ink">{sheltered.toLocaleString()}</span>
          <span className="tabular-nums"> / {capacity.toLocaleString()}</span> people sheltered
          <span className="block text-xs">
            {shelters.length} {shelters.length === 1 ? 'shelter' : 'shelters'}:{' '}
            {CENTER_STATUSES.map((s) => `${byStatus[s]} ${STATUS_STYLES[s].label.toLowerCase()}`).join(', ')}
          </span>
        </p>
      </div>
      <ul className="flex flex-col gap-3">
        {shelters.map((s) => (
          <li key={s.center_id}>
            <div className="flex items-center gap-2">
              <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink" title={s.center_name}>
                {s.center_name}
              </span>
              <StatusBadge style={statusStyle(s.status)} />
            </div>
            <div className="mt-1 flex items-center gap-3">
              <DataBar value={s.current_occupancy} max={s.max_capacity} label={`Occupancy of ${s.center_name}`} showText={false} className="min-w-0 flex-1" />
              <span className="shrink-0 text-xs tabular-nums text-ink-muted">
                {s.current_occupancy.toLocaleString()} / {s.max_capacity.toLocaleString()}
              </span>
            </div>
          </li>
        ))}
      </ul>
      {hiddenNonShelters > 0 && (
        <p className="text-xs text-ink-muted">
          {hiddenNonShelters} {hiddenNonShelters === 1 ? 'center is' : 'centers are'} not designated shelters and not shown (see Centers).
        </p>
      )}
    </>
  )
}

function RoadClosures({ counts, total }: { counts: Record<string, number>; total: number }) {
  const closed = CLOSURES.reduce((n, s) => n + (counts[s] ?? 0), 0)
  return (
    <>
      <p className="text-sm text-ink-muted">
        <span className="text-2xl font-bold tabular-nums text-ink">{closed.toLocaleString()}</span> of{' '}
        <span className="tabular-nums">{total.toLocaleString()}</span> road segments closed
      </p>
      <SegmentedBar
        label="Road closures"
        parts={CLOSURES.map((s) => ({ key: s, label: ROAD_STATUS_STYLES[s].label, value: counts[s] ?? 0, color: ROAD_STATUS_STYLES[s].color }))}
      />
      <ul>
        {CLOSURES.map((s) => (
          <KeyRow key={s} style={ROAD_STATUS_STYLES[s]} value={counts[s] ?? 0} />
        ))}
      </ul>
    </>
  )
}

function HelpByStatus({ help }: { help: HelpRequest[] }) {
  const counts = Object.fromEntries(HELP_STATUSES.map((s) => [s, help.filter((r) => r.status === s).length])) as Record<HelpStatus, number>
  const open = (['new', 'acknowledged', 'responding'] as const).map((s) => ({
    key: s,
    label: HELP_STATUS_STYLES[s].label,
    value: counts[s],
    color: HELP_STATUS_STYLES[s].color,
  }))
  return (
    <>
      <p className="text-sm text-ink-muted">
        <span className="text-2xl font-bold tabular-nums text-ink">{open.reduce((n, p) => n + p.value, 0)}</span> open
      </p>
      <SegmentedBar label="Open help requests by status" parts={open} />
      <ul>
        {HELP_STATUSES.map((s) => (
          <KeyRow key={s} style={HELP_STATUS_STYLES[s]} value={counts[s]} />
        ))}
      </ul>
    </>
  )
}

/** Two cards' worth of placeholder, the height of a typical card. */
function CardSkeletons() {
  return (
    <div className="flex flex-col gap-2" aria-hidden="true">
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-24 w-full" />
    </div>
  )
}

/** A headline figure, a bar and `rows` key rows: the shape of each visualizer. */
function VisualSkeleton({ rows }: { rows: number }) {
  return (
    <div className="flex flex-col gap-3" aria-hidden="true">
      <Skeleton className="h-9 w-40" />
      <Skeleton className="h-3 w-full" />
      <div>
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex h-6 items-center">
            <Skeleton className="h-4 w-full" />
          </div>
        ))}
      </div>
    </div>
  )
}

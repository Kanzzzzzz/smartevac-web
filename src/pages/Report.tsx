import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Download, Flame, Printer, RefreshCw } from 'lucide-react'
import { useAuth } from '../auth/authContext'
import { FeedbackBanner } from '../components/FeedbackBanner'
import { StatusBadge } from '../components/StatusBadge'
import { StatusIcon } from '../components/StatusIcon'
import { Button } from '../components/ui/Button'
import { Page, PageHeader } from '../components/ui/PageHeader'
import { RelativeTime } from '../components/ui/RelativeTime'
import { ErrorState, RetryBanner, Skeleton } from '../components/ui/States'
import { statusStyle } from '../lib/centerStatus'
import { toCsv } from '../lib/csv'
import { hazardLabel, isHazard, levelStyle, loadDisasterState, HAZARD_ICON_PATHS, type DisasterState } from '../lib/disaster'
import { downloadText } from '../lib/download'
import { HELP_REQUEST_LIMIT, HELP_STATUS_STYLES, HELP_STATUSES } from '../lib/helpRequests'
import { useHelpRequests } from '../lib/helpRequestsContext'
import { incidentLabel } from '../lib/incidents'
import { fetchLogPage, fetchLogRange, type LogEntry } from '../lib/log'
import { logAction, TARGET_LABELS } from '../lib/logActions'
import { changeText } from '../lib/logText'
import { loadMapData, type MapData } from '../lib/mapData'
import { roadStatusStyle } from '../lib/roadStatus'
import { segmentLengthText, segmentName, type SegmentRow } from '../lib/segments'
import { dayKey, formatFull } from '../lib/timeFormat'
import type { Feedback } from '../lib/useAdminAction'
import { useTimeFormat } from '../lib/useTimeFormat'

const REPORT_LOG_SIZE = 50

/** One read, kept as a snapshot until the next Refresh. A failed refresh keeps the last data. */
interface Snapshot<T> {
  data: T | null
  error: string | null
  loading: boolean
}

function useSnapshot<T>(load: () => Promise<T>, generation: number): Snapshot<T> {
  const [state, setState] = useState<Snapshot<T>>({ data: null, error: null, loading: true })
  useEffect(() => {
    let cancelled = false
    load()
      .then((data) => {
        if (!cancelled) setState({ data, error: null, loading: false })
      })
      .catch((err: unknown) => {
        if (!cancelled) setState((prev) => ({ data: prev.data, error: err instanceof Error ? err.message : String(err), loading: false }))
      })
    return () => {
      cancelled = true
    }
  }, [load, generation])
  return state
}

const loadLog = () => fetchLogPage({ targetType: null, after: null, pageSize: REPORT_LOG_SIZE }).then((p) => p.entries)

/**
 * On screen a time follows the Time display preference; on paper it is always
 * the exact time with its date (formatFull), whatever the preference says.
 */
function ReportTime({ iso }: { iso: string }) {
  const fmt = useTimeFormat()
  return (
    <>
      <span className="print:hidden">
        <RelativeTime iso={iso} />
      </span>
      <time dateTime={iso} className="hidden print:inline">
        {fmt.full(iso)}
      </time>
    </>
  )
}

function ReportSection({ id, title, actions, children }: { id: string; title: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby={`${id}-heading`} className="report-section rounded-panel border border-line bg-surface print:border-0">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-6 py-4 print:px-0">
        <h2 id={`${id}-heading`} className="text-lg font-semibold text-ink">
          {title}
        </h2>
        {actions && <div className="flex flex-wrap items-center gap-2 print:hidden">{actions}</div>}
      </header>
      <div className="px-6 py-4 print:px-0">{children}</div>
    </section>
  )
}

/** A section's loading, error and stale states around its content. */
function SectionBody<T>({ snap, rows = 3, label, onRetry, children }: { snap: Snapshot<T>; rows?: number; label: string; onRetry: () => void; children: (data: T) => ReactNode }) {
  if (snap.data === null) {
    if (snap.error) return <ErrorState title={`Couldn't load ${label}`} detail={snap.error} onRetry={onRetry} retrying={snap.loading} />
    return (
      <div role="status" className="flex flex-col gap-2">
        <span className="sr-only">Loading {label}…</span>
        {Array.from({ length: rows }, (_, i) => (
          <Skeleton key={i} className="h-8 w-full" />
        ))}
      </div>
    )
  }
  return (
    <>
      {snap.error && (
        <RetryBanner className="mb-3 print:hidden" message={`Couldn’t refresh ${label}: ${snap.error}. Showing the earlier data.`} onRetry={onRetry} retrying={snap.loading} />
      )}
      {children(snap.data)}
    </>
  )
}

const TH = 'py-2 pr-4 text-left text-xs font-semibold text-ink-muted'
const TD = 'py-2 pr-4 align-top'

/**
 * A print-ready situation report as of now: the active alert, shelters, road
 * closures, fires, help request counts (counts only) and the latest audit
 * entries, with CSV downloads. A snapshot: Refresh takes a new one, so the
 * page cannot change while it is being printed. Uses the loaders the app
 * already has; no new queries.
 */
export function ReportPage() {
  const { profile } = useAuth()
  const help = useHelpRequests()
  const fmt = useTimeFormat()
  const [generation, setGeneration] = useState(0)
  const [generatedAt, setGeneratedAt] = useState(() => new Date())

  const map = useSnapshot<MapData>(loadMapData, generation)
  const disaster = useSnapshot<DisasterState>(loadDisasterState, generation)
  const log = useSnapshot<LogEntry[]>(loadLog, generation)

  // Help counts are taken from the dashboard's shared list at generation time.
  const [helpSnap, setHelpSnap] = useState<{ generation: number; counts: Record<string, number>; total: number; latest: string | null } | null>(null)
  if (help.requests && helpSnap?.generation !== generation) {
    const counts = Object.fromEntries(HELP_STATUSES.map((s) => [s, help.requests!.filter((r) => r.status === s).length]))
    const latest = help.requests.flatMap((r) => [r.receivedAt, r.statusAt]).filter((t): t is string => t !== null).sort().at(-1) ?? null
    setHelpSnap({ generation, counts, total: help.requests.length, latest })
  }

  function refresh() {
    setGeneratedAt(new Date())
    setGeneration((n) => n + 1)
  }

  const shelters = useMemo(
    () => (map.data ? map.data.centers.features.map((f) => f.properties).filter((c) => c.is_shelter).sort((a, b) => a.center_name.localeCompare(b.center_name)) : null),
    [map.data],
  )
  const closures = useMemo(
    () =>
      map.data
        ? [...map.data.segments.values()]
            .filter((s) => s.status !== 'open')
            .sort((a, b) => segmentName(a).localeCompare(segmentName(b)) || (a.updated_at ?? '').localeCompare(b.updated_at ?? ''))
        : null,
    [map.data],
  )

  // When the data last changed: the newest of the audit log, help requests,
  // the alert, road closures and fire markers in this snapshot.
  const lastUpdated = [
    log.data?.[0]?.timestamp,
    helpSnap?.latest,
    disaster.data?.activatedAt,
    ...(closures ?? []).map((s) => s.updated_at),
    ...(map.data?.incidentList ?? []).map((m) => m.createdAt),
  ]
    .filter((t): t is string => typeof t === 'string')
    .sort()
    .at(-1)

  const stamp = dayKey(generatedAt)

  return (
    <Page width="medium">
      <PageHeader
        title="Situation report"
        description="A snapshot for printing or sharing. Help requests appear as counts only, with no names or contact details."
        actions={
          <>
            <Button variant="quiet" icon={RefreshCw} onClick={refresh} className="print:hidden">
              Refresh
            </Button>
            <Button variant="primary" icon={Printer} onClick={() => window.print()} className="print:hidden">
              Print / Save as PDF
            </Button>
          </>
        }
      />

      <dl className="grid grid-cols-1 gap-x-6 gap-y-2 rounded-panel border border-line bg-surface px-6 py-4 text-sm sm:grid-cols-3 print:border-0 print:px-0">
        <div>
          <dt className="text-xs font-medium text-ink-muted">Generated</dt>
          <dd className="font-semibold text-ink">{formatFull(generatedAt, fmt.clock)}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-ink-muted">Generated by</dt>
          <dd className="font-semibold text-ink">
            {profile.status === 'ready' ? `${profile.profile.admin_name} (${profile.profile.role.replace('_', ' ')})` : '…'}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-ink-muted">Data last updated</dt>
          <dd className="font-semibold text-ink">{lastUpdated ? formatFull(lastUpdated, fmt.clock) : 'Loading…'}</dd>
        </div>
      </dl>

      <ReportSection id="report-alert" title="Active alert">
        <SectionBody snap={disaster} label="the active alert" rows={2} onRetry={refresh}>
          {(d) =>
            d.hazard === 'none' ? (
              <p className="text-base text-ink">No active alert. Level Normal.</p>
            ) : (
              <div>
                <p className="flex flex-wrap items-center gap-3 text-xl font-bold text-ink">
                  {isHazard(d.hazard) && (
                    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d={HAZARD_ICON_PATHS[d.hazard]} />
                    </svg>
                  )}
                  {hazardLabel(d.hazard)}
                  <StatusBadge style={levelStyle(d.level)} />
                </p>
                <p className={`mt-2 text-base ${d.message ? 'whitespace-pre-line text-ink' : 'italic text-ink-muted'}`}>{d.message ?? 'No message.'}</p>
                {d.activatedAt && (
                  <p className="mt-2 text-sm text-ink-muted">
                    Set <ReportTime iso={d.activatedAt} /> by {d.activatedByName ?? 'an unknown admin'}
                  </p>
                )}
              </div>
            )
          }
        </SectionBody>
      </ReportSection>

      <ReportSection
        id="report-shelters"
        title="Shelters"
        actions={
          <Button icon={Download} disabled={!shelters?.length} onClick={() => shelters && downloadText(`smartevac-shelters-${stamp}.csv`, sheltersCsv(shelters))}>
            Download CSV
          </Button>
        }
      >
        <SectionBody snap={map} label="the shelters" onRetry={refresh}>
          {() =>
            shelters!.length === 0 ? (
              <p className="text-sm text-ink-muted">No designated shelters. A commander designates them on the Centers page.</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-line">
                    <th className={TH}>Shelter</th>
                    <th className={TH}>Status</th>
                    <th className={`${TH} text-right`}>People</th>
                    <th className={`${TH} text-right`}>Capacity</th>
                    <th className={TH}>Area</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {shelters!.map((c) => (
                    <tr key={c.center_id}>
                      <td className={`${TD} font-medium text-ink`}>{c.center_name}</td>
                      <td className={TD}>
                        <StatusBadge style={statusStyle(c.status)} />
                      </td>
                      <td className={`${TD} text-right tabular-nums text-ink`}>{c.current_occupancy}</td>
                      <td className={`${TD} text-right tabular-nums text-ink`}>{c.max_capacity}</td>
                      <td className={`${TD} text-ink-muted`}>{c.in_scope ? 'Poblacion' : 'Outside Poblacion'}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-line-strong font-semibold text-ink">
                    <td className={TD}>Total</td>
                    <td className={TD} />
                    <td className={`${TD} text-right tabular-nums`}>{shelters!.reduce((n, c) => n + c.current_occupancy, 0)}</td>
                    <td className={`${TD} text-right tabular-nums`}>{shelters!.reduce((n, c) => n + c.max_capacity, 0)}</td>
                    <td className={TD} />
                  </tr>
                </tfoot>
              </table>
            )
          }
        </SectionBody>
      </ReportSection>

      <ReportSection
        id="report-closures"
        title="Road closures (Poblacion)"
        actions={
          <Button icon={Download} disabled={!closures?.length} onClick={() => closures && downloadText(`smartevac-road-closures-${stamp}.csv`, closuresCsv(closures, fmt.clock))}>
            Download CSV
          </Button>
        }
      >
        <SectionBody snap={map} label="the road closures" onRetry={refresh}>
          {() =>
            closures!.length === 0 ? (
              <p className="text-sm text-ink-muted">No closures: every road segment in Poblacion is open.</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-line">
                    <th className={TH}>Road</th>
                    <th className={TH}>Status</th>
                    <th className={TH}>Since</th>
                    <th className={TH}>By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {closures!.map((s) => (
                    <tr key={s.segment_id}>
                      <td className={TD}>
                        <span className="font-medium text-ink">{segmentName(s)}</span>
                        <span className="block text-xs text-ink-muted">
                          {[s.way_id ? `OSM ${s.way_id}` : null, segmentLengthText(s)].filter(Boolean).join(', ')}
                        </span>
                      </td>
                      <td className={TD}>
                        <StatusBadge style={roadStatusStyle(s.status)} />
                      </td>
                      <td className={`${TD} text-ink`}>{s.updated_at ? <ReportTime iso={s.updated_at} /> : 'Not recorded'}</td>
                      <td className={`${TD} text-ink-muted`}>{s.updatedByName ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          }
        </SectionBody>
      </ReportSection>

      <ReportSection id="report-fires" title="Active fire markers">
        <SectionBody snap={map} label="the fire markers" rows={2} onRetry={refresh}>
          {(d) =>
            d.incidentList.length === 0 ? (
              <p className="text-sm text-ink-muted">No active fire markers.</p>
            ) : (
              <ul className="divide-y divide-line">
                {d.incidentList.map((m) => (
                  <li key={m.marker_id} className="py-3 first:pt-0 last:pb-0">
                    <p className="flex items-center gap-2 font-semibold text-ink">
                      <Flame aria-hidden="true" className="h-4 w-4 text-status-blocked" strokeWidth={2.25} />
                      {incidentLabel(m, fmt.clock)}
                    </p>
                    <p className={`mt-1 text-sm ${m.note ? 'text-ink' : 'italic text-ink-muted'}`}>{m.note ?? 'No note.'}</p>
                    <p className="mt-1 text-xs text-ink-muted">
                      Marked <ReportTime iso={m.createdAt} /> by {m.createdByName ?? 'an unknown admin'} at{' '}
                      <span className="font-mono tabular-nums">
                        {m.latitude.toFixed(5)}, {m.longitude.toFixed(5)}
                      </span>
                    </p>
                  </li>
                ))}
              </ul>
            )
          }
        </SectionBody>
      </ReportSection>

      <ReportSection id="report-help" title="Help requests by status">
        {helpSnap === null ? (
          help.error ? (
            <ErrorState title="Couldn't load the help requests" detail={help.error} onRetry={() => void help.refresh()} retrying={help.loading} />
          ) : (
            <div role="status" className="flex flex-col gap-2">
              <span className="sr-only">Loading help request counts…</span>
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
            </div>
          )
        ) : helpSnap.total === 0 ? (
          <p className="text-sm text-ink-muted">No help requests have been received.</p>
        ) : (
          <>
            <table className="w-full max-w-sm text-sm">
              <tbody className="divide-y divide-line">
                {HELP_STATUSES.map((s) => (
                  <tr key={s}>
                    <th scope="row" className={`${TD} text-left font-normal`}>
                      <span className="inline-flex items-center gap-2 text-ink">
                        <StatusIcon style={HELP_STATUS_STYLES[s]} size={18} />
                        {HELP_STATUS_STYLES[s].label}
                      </span>
                    </th>
                    <td className={`${TD} text-right font-semibold tabular-nums text-ink`}>{helpSnap.counts[s]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-xs text-ink-muted">
              Counts only.{helpSnap.total >= HELP_REQUEST_LIMIT ? ` Of the latest ${HELP_REQUEST_LIMIT} requests.` : ''}
            </p>
          </>
        )}
      </ReportSection>

      <ReportSection id="report-log" title={`Latest ${REPORT_LOG_SIZE} audit log entries`} actions={<LogCsvForm />}>
        <SectionBody snap={log} label="the audit log" rows={5} onRetry={refresh}>
          {(entries) =>
            entries.length === 0 ? (
              <p className="text-sm text-ink-muted">No changes recorded yet.</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-line">
                    <th className={TH}>Time</th>
                    <th className={TH}>What changed</th>
                    <th className={TH}>Change</th>
                    <th className={TH}>By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {entries.map((e) => {
                    const action = logAction(e.update_action)
                    return (
                      <tr key={e.update_id}>
                        <td className={`${TD} whitespace-nowrap text-ink`}>
                          <ReportTime iso={e.timestamp} />
                        </td>
                        <td className={TD}>
                          <span className="text-ink">{action?.label ?? e.update_action}</span>
                          <span className="block text-xs text-ink-muted">{TARGET_LABELS[e.target_type] ?? e.target_type}</span>
                        </td>
                        <td className={`${TD} text-ink`}>{changeText(action?.values, e.old_value, e.new_value) ?? '—'}</td>
                        <td className={`${TD} text-ink-muted`}>{e.admin_name ?? 'Unknown admin'}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )
          }
        </SectionBody>
      </ReportSection>
    </Page>
  )
}

function sheltersCsv(shelters: { center_id: number; center_name: string; status: string; current_occupancy: number; max_capacity: number; in_scope: boolean }[]): string {
  return toCsv(
    ['center_id', 'shelter', 'status', 'people', 'capacity', 'in_poblacion_scope'],
    shelters.map((c) => [c.center_id, c.center_name, statusStyle(c.status).label, c.current_occupancy, c.max_capacity, c.in_scope]),
  )
}

function closuresCsv(closures: SegmentRow[], clock: '12h' | '24h'): string {
  return toCsv(
    ['segment_id', 'road', 'osm_way', 'length_m', 'status', 'since_utc', 'since_janiuay', 'by'],
    closures.map((s) => [
      s.segment_id,
      segmentName(s),
      s.way_id,
      s.lengthMeters === null ? null : Math.round(s.lengthMeters),
      roadStatusStyle(s.status).label,
      s.updated_at,
      s.updated_at ? formatFull(s.updated_at, clock) : null,
      s.updatedByName,
    ]),
  )
}

/** "Download log CSV" for a date range (Janiuay days), read through the Log's cursor paging. */
function LogCsvForm() {
  const fmt = useTimeFormat()
  const today = dayKey(new Date())
  const [from, setFrom] = useState(() => dayKey(new Date(Date.now() - 6 * 86_400_000)))
  const [to, setTo] = useState(today)
  const [pending, setPending] = useState(false)
  const [feedback, setFeedback] = useState<Feedback | null>(null)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!from || !to) return setFeedback({ type: 'error', message: 'Choose both dates.' })
    if (from > to) return setFeedback({ type: 'error', message: 'The start date is after the end date.' })
    setPending(true)
    setFeedback(null)
    try {
      const { entries, capped } = await fetchLogRange(new Date(`${from}T00:00:00+08:00`), new Date(`${to}T23:59:59.999+08:00`))
      downloadText(
        `smartevac-audit-log-${from}-to-${to}.csv`,
        toCsv(
          ['update_id', 'time_utc', 'time_janiuay', 'admin', 'target_type', 'target_id', 'action', 'action_label', 'old_value', 'new_value'],
          entries.map((e) => [e.update_id, e.timestamp, formatFull(e.timestamp, fmt.clock), e.admin_name, e.target_type, e.target_id, e.update_action, logAction(e.update_action)?.label ?? null, e.old_value, e.new_value]),
        ),
      )
      setFeedback({
        type: 'success',
        message: `${entries.length} ${entries.length === 1 ? 'entry' : 'entries'} downloaded${capped ? ' (stopped at 20,000; choose a shorter range for the rest)' : ''}.`,
      })
    } catch (err) {
      setFeedback({ type: 'error', message: `Could not read the audit log: ${err instanceof Error ? err.message : String(err)}` })
    } finally {
      setPending(false)
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="flex flex-wrap items-end gap-2" aria-label="Download the audit log as CSV">
      <label className="text-xs font-semibold text-ink-muted">
        From
        <input type="date" value={from} max={today} onChange={(e) => setFrom(e.target.value)} className="mt-1 block h-8 rounded-control border border-line-strong bg-surface px-2 text-sm text-ink" />
      </label>
      <label className="text-xs font-semibold text-ink-muted">
        To
        <input type="date" value={to} max={today} onChange={(e) => setTo(e.target.value)} className="mt-1 block h-8 rounded-control border border-line-strong bg-surface px-2 text-sm text-ink" />
      </label>
      <Button type="submit" icon={Download} pending={pending} pendingLabel="Reading…">
        Download log CSV
      </Button>
      {feedback && <FeedbackBanner className="w-full" feedback={feedback} onDismiss={() => setFeedback(null)} />}
    </form>
  )
}

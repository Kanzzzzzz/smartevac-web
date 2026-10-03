import { useEffect, useMemo, useRef, useState } from 'react'
import { Building2, Flame, LifeBuoy, RefreshCw, ScrollText, TrafficCone, TriangleAlert, User, type LucideIcon } from 'lucide-react'
import { Button } from '../components/ui/Button'
import { Page, PageHeader } from '../components/ui/PageHeader'
import { RelativeTime } from '../components/ui/RelativeTime'
import { EmptyState, ErrorState, RetryBanner, Skeleton } from '../components/ui/States'
import { StatusBadge } from '../components/StatusBadge'
import { statusStyle } from '../lib/centerStatus'
import { hazardLabel, levelStyle } from '../lib/disaster'
import { helpStatusStyle } from '../lib/helpRequests'
import { fetchLogPage, LOG_PAGE_SIZE, type LogCursor, type LogEntry, type LogTargetType } from '../lib/log'
import { logAction, TARGET_LABELS, type LogValueKind } from '../lib/logActions'
import { useLiveRefresh } from '../lib/liveContext'
import { roadStatusStyle } from '../lib/roadStatus'
import { shelterLabel } from '../lib/shelter'
import { dayKey, formatDayHeading } from '../lib/timeFormat'
import { useTimeFormat } from '../lib/useTimeFormat'

const FILTERS: { value: LogTargetType | null; label: string }[] = [
  { value: null, label: 'All' },
  { value: 'road', label: 'Roads' },
  { value: 'center', label: 'Centers' },
  { value: 'account', label: 'Accounts' },
  { value: 'disaster', label: 'Disaster' },
  { value: 'incident', label: 'Incidents' },
  { value: 'help_request', label: 'Help' },
]

/**
 * The audit log, newest first, 50 entries at a time with "Load more".
 * Target ids are shown raw for now (resolving them to road/center names is
 * a later enhancement).
 */
export function LogPage({ pageSize = LOG_PAGE_SIZE }: { pageSize?: number }) {
  const [filter, setFilter] = useState<LogTargetType | null>(null)
  const [entries, setEntries] = useState<LogEntry[] | null>(null)
  const [next, setNext] = useState<LogCursor | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [reloadToken, setReloadToken] = useState(0)
  /** Bumped whenever the list restarts, so a "Load more" still in flight for the old list is ignored. */
  const generation = useRef(0)

  useEffect(() => {
    let cancelled = false
    fetchLogPage({ targetType: filter, after: null, pageSize })
      .then((page) => {
        if (cancelled) return
        setEntries(page.entries)
        setNext(page.next)
        setError(null)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : String(err))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [filter, reloadToken, pageSize])

  function restart() {
    generation.current += 1
    setLoading(true)
    setLoadingMore(false)
    setEntries(null)
    setNext(null)
  }

  function changeFilter(value: LogTargetType | null) {
    if (value === filter) return
    restart()
    setFilter(value)
  }

  function reload() {
    restart()
    setReloadToken((n) => n + 1)
  }

  // New entries arrive at the top: refetch the first page and merge it in front
  // of whatever is already shown, so pages the admin loaded further down stay.
  // A failed refresh keeps the list and says so; Try again runs it once more.
  const filterRef = useRef(filter)
  useEffect(() => {
    filterRef.current = filter
  })
  const [refreshError, setRefreshError] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  async function refreshTop() {
    const asked = filterRef.current
    const startedGeneration = generation.current
    try {
      const page = await fetchLogPage({ targetType: asked, after: null, pageSize })
      if (generation.current !== startedGeneration || filterRef.current !== asked) return
      // The cursor stays: it marks the end of the list, which this only prepends to.
      // (Before the first load finishes there is nothing to merge into; that load is fresh anyway.)
      setEntries((prev) => {
        if (!prev) return prev
        const fresh = new Set(page.entries.map((e) => e.update_id))
        return [...page.entries, ...prev.filter((e) => !fresh.has(e.update_id))]
      })
      setRefreshError(null)
    } catch (err) {
      if (generation.current === startedGeneration) setRefreshError(err instanceof Error ? err.message : String(err))
    }
  }
  useLiveRefresh(refreshTop)

  async function retryRefresh() {
    setRefreshing(true)
    await refreshTop()
    setRefreshing(false)
  }

  async function loadMore() {
    if (!next || loadingMore) return
    const started = generation.current
    setLoadingMore(true)
    try {
      const page = await fetchLogPage({ targetType: filter, after: next, pageSize })
      if (generation.current !== started) return
      setEntries((prev) => [...(prev ?? []), ...page.entries])
      setNext(page.next)
    } catch (err) {
      if (generation.current === started) setError(err instanceof Error ? err.message : String(err))
    } finally {
      if (generation.current === started) setLoadingMore(false)
    }
  }

  const days = useMemo(() => groupByDay(entries ?? []), [entries])

  return (
    <Page width="wide">
      <PageHeader
        title="Audit log"
        description="Every change made through the command center, newest first, grouped by day."
        actions={
          <Button variant="quiet" icon={RefreshCw} onClick={reload} pending={loading} pendingLabel="Reloading…">
            Reload
          </Button>
        }
      />

      {/* Stays in view while the list scrolls (64px tall: day headings stick below it). */}
      <div className="sticky top-0 z-20 -mx-6 -my-3 flex h-16 items-center bg-canvas px-6">
        <div role="group" aria-label="Filter by target" className="flex w-fit flex-wrap gap-1 rounded-panel border border-line bg-surface p-1">
          {FILTERS.map((f) => (
            <button
              key={f.label}
              type="button"
              aria-pressed={filter === f.value}
              onClick={() => changeFilter(f.value)}
              className={`h-8 rounded-control px-3 text-sm font-semibold ${
                filter === f.value ? 'bg-ink text-surface' : 'text-ink-muted hover:bg-sunken hover:text-ink'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {error &&
        (entries === null ? (
          <ErrorState title="Couldn't load the audit log" detail={error} onRetry={reload} retrying={loading} />
        ) : (
          <RetryBanner message={`${error}. The entries below are still accurate.`} onRetry={() => void loadMore()} retrying={loadingMore} />
        ))}
      {refreshError && entries !== null && (
        <RetryBanner
          message={`Couldn’t check for new entries: ${refreshError}. Showing the entries that loaded earlier.`}
          onRetry={() => void retryRefresh()}
          retrying={refreshing}
        />
      )}

      {loading || entries === null ? (
        !error && <LogSkeleton />
      ) : entries.length === 0 ? (
        <EmptyState
          icon={ScrollText}
          title={`No entries${filter ? ` for ${filter === 'disaster' ? 'the active disaster' : `${TARGET_LABELS[filter].toLowerCase()}s`}` : ''} yet`}
          description="Changes made in the command center appear here as they happen."
        />
      ) : (
        <>
          <div role="table" aria-label="Audit log entries" className="rounded-panel border border-line bg-surface">
            <div role="rowgroup">
              <LogHeader />
            </div>
            {days.map((day, i) => (
              <div role="rowgroup" key={day.key}>
                <div role="row" className="sticky top-16 z-10 flex h-10 items-center border-t border-line bg-sunken px-4">
                  <span role="rowheader" className="text-sm font-semibold text-ink">
                    {day.label}
                    <span className="ml-2 font-normal tabular-nums text-ink-muted">
                      {/* The last day may continue on the next page. */}
                      {day.entries.length}{' '}
                      {next && i === days.length - 1 ? 'shown so far' : day.entries.length === 1 ? 'entry' : 'entries'}
                    </span>
                  </span>
                </div>
                {day.entries.map((entry) => (
                  <LogRow key={entry.update_id} entry={entry} />
                ))}
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between gap-3 text-sm text-ink-muted">
            <span className="tabular-nums">
              Showing {entries.length} {entries.length === 1 ? 'entry' : 'entries'}.{next ? '' : ' That is the whole log.'}
            </span>
            {next && (
              <Button size="md" onClick={() => void loadMore()} pending={loadingMore} pendingLabel="Loading…">
                Load more
              </Button>
            )}
          </div>
        </>
      )}
    </Page>
  )
}

/** Consecutive entries that share a Janiuay calendar day ("Today", "Yesterday", "Monday, 28 September"). */
function groupByDay(entries: LogEntry[]): { key: string; label: string; entries: LogEntry[] }[] {
  const now = new Date()
  const groups: { key: string; label: string; entries: LogEntry[] }[] = []
  for (const entry of entries) {
    const key = dayKey(entry.timestamp)
    const last = groups[groups.length - 1]
    if (last && last.key === key) last.entries.push(entry)
    else groups.push({ key, label: formatDayHeading(entry.timestamp, now), entries: [entry] })
  }
  return groups
}

function LogHeader() {
  return (
    <div role="row" className="grid h-10 grid-cols-log items-center gap-4 rounded-t-panel bg-surface px-4 text-xs font-semibold text-ink-muted">
      <span role="columnheader">Time</span>
      <span role="columnheader">What changed</span>
      <span role="columnheader">Change</span>
      <span role="columnheader">By</span>
    </div>
  )
}

/** Header, a day heading and rows at their real heights. */
function LogSkeleton() {
  return (
    <div role="status" className="rounded-panel border border-line bg-surface">
      <span className="sr-only">Loading the audit log…</span>
      <div aria-hidden="true">
        <LogHeader />
        <div className="flex h-10 items-center border-t border-line bg-sunken px-4">
          <Skeleton className="h-4 w-32" />
        </div>
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="flex h-16 items-center border-t border-line px-4">
            <Skeleton className="h-8 w-full" />
          </div>
        ))}
      </div>
    </div>
  )
}

/** A log row is about 64px; content-visibility uses it until the row has been drawn once. */
const LOG_ROW_PX = 64

function LogRow({ entry }: { entry: LogEntry }) {
  const action = logAction(entry.update_action)
  const fmt = useTimeFormat()
  return (
    <div
      role="row"
      className="cv-auto grid min-h-16 grid-cols-log items-center gap-4 border-t border-line px-4 py-2 hover:bg-canvas"
      style={{ containIntrinsicSize: `auto ${LOG_ROW_PX}px` }}
    >
      <span role="cell" className="flex flex-col">
        <time dateTime={entry.timestamp} title={fmt.full(entry.timestamp)} className="text-sm font-medium tabular-nums text-ink">
          {fmt.time(entry.timestamp)}
        </time>
        {/* The age only in relative mode: in exact mode the time above says it all. */}
        {fmt.display === 'relative' && <RelativeTime iso={entry.timestamp} className="text-xs text-ink-muted" />}
      </span>
      <span role="cell" className="flex min-w-0 flex-col items-start gap-1">
        {action ? (
          <span className="text-sm font-semibold text-ink">{action.label}</span>
        ) : (
          <code className="rounded-control bg-sunken px-1 font-mono text-xs text-ink" title="Unrecognised action code">
            {entry.update_action}
          </code>
        )}
        <span className="flex min-w-0 max-w-full items-center gap-2">
          <TargetBadge type={entry.target_type} />
          <span className="truncate font-mono text-xs text-ink-muted" title={entry.target_id}>
            {entry.target_id}
          </span>
        </span>
      </span>
      <span role="cell" className="min-w-0 text-sm">
        <Change kind={action?.values ?? null} oldValue={entry.old_value} newValue={entry.new_value} />
      </span>
      <span role="cell" className="min-w-0 text-sm">
        {entry.admin_name ? (
          <span className="text-ink">{entry.admin_name}</span>
        ) : (
          <span className="italic text-ink-muted" title={entry.admin_id ?? undefined}>
            {entry.admin_id ? 'Unknown admin' : 'No admin recorded'}
          </span>
        )}
      </span>
    </div>
  )
}

const TARGET_ICONS: Record<string, LucideIcon> = {
  road: TrafficCone,
  center: Building2,
  account: User,
  disaster: TriangleAlert,
  incident: Flame,
  help_request: LifeBuoy,
}

function TargetBadge({ type }: { type: string }) {
  const label = TARGET_LABELS[type] ?? type
  const Icon = TARGET_ICONS[type]
  return (
    <span className="inline-flex h-6 items-center gap-1 rounded-control border border-line-strong bg-surface px-2 text-xs font-medium text-ink">
      {Icon && <Icon aria-hidden="true" className="h-4 w-4" strokeWidth={2} />}
      {label}
    </span>
  )
}

function Change({ kind, oldValue, newValue }: { kind: LogValueKind | null; oldValue: string | null; newValue: string | null }) {
  const arrow = <span aria-label="changed to" className="text-ink-muted">→</span>
  if (kind === 'push-title') {
    return newValue ? (
      <span className="break-words text-ink">
        <span className="text-ink-muted">Title:</span> &ldquo;{newValue}&rdquo;
      </span>
    ) : (
      <Missing />
    )
  }
  if (kind === 'road-status' || kind === 'center-status' || kind === 'help-status') {
    const style = kind === 'road-status' ? roadStatusStyle : kind === 'help-status' ? helpStatusStyle : statusStyle
    return (
      <span className="inline-flex flex-wrap items-center gap-2">
        {oldValue ? <StatusBadge style={style(oldValue)} /> : <Missing />}
        {arrow}
        {newValue ? <StatusBadge style={style(newValue)} /> : <Missing />}
      </span>
    )
  }
  if (kind === 'shelter' || kind === 'suitability') {
    const text = kind === 'shelter' ? shelterText : legacySuitabilityText
    return (
      <span className="text-ink">
        {text(oldValue)} {arrow} {text(newValue)}
      </span>
    )
  }
  if (kind === 'disaster') {
    return (
      <span className="inline-flex flex-wrap items-center gap-2">
        <DisasterValue value={oldValue} />
        {arrow}
        <DisasterValue value={newValue} />
      </span>
    )
  }
  const before = oldValue ?? '—'
  const after = newValue ?? '—'
  let delta: string | null = null
  if (kind === 'count' && oldValue !== null && newValue !== null && /^\d+$/.test(oldValue) && /^\d+$/.test(newValue)) {
    const d = Number(newValue) - Number(oldValue)
    delta = d > 0 ? `+${d}` : String(d)
  }
  return (
    <span className="tabular-nums text-ink">
      {before} {arrow} {after}
      {delta && <span className="ml-2 text-xs text-ink-muted">({delta} people)</span>}
    </span>
  )
}

/** "typhoon/warning" -> "Typhoon" plus the level badge. */
function DisasterValue({ value }: { value: string | null }) {
  const [hazard, level] = value?.split('/') ?? []
  if (!hazard || !level) return value ? <span className="text-ink">{value}</span> : <Missing />
  return (
    <span className="inline-flex items-center gap-2">
      <span className="text-ink">{hazard === 'none' ? 'None' : hazardLabel(hazard)}</span>
      <StatusBadge style={levelStyle(level)} />
    </span>
  )
}

/** "shelter" / "not_shelter" -> the Centers badge's wording; anything else raw. */
function shelterText(value: string | null): string {
  if (value === 'shelter') return shelterLabel(true)
  if (value === 'not_shelter') return shelterLabel(false)
  return value ?? '—'
}

/**
 * Old CENTER_SUITABILITY_CHANGED rows (before migration 20261001234500):
 * "typhoon+earthquake" -> "Typhoon shelter and earthquake ground", in the
 * wording the dashboard used then.
 */
function legacySuitabilityText(value: string | null): string {
  if (value === null) return '—'
  const parts = value.split('+')
  const typhoon = parts.includes('typhoon')
  const earthquake = parts.includes('earthquake')
  if (typhoon && earthquake) return 'Typhoon shelter and earthquake ground'
  if (typhoon) return 'Typhoon shelter'
  if (earthquake) return 'Earthquake ground only'
  return 'Not a shelter or ground'
}

function Missing() {
  return <span className="text-ink-muted">—</span>
}

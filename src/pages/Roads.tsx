import { useEffect, useMemo, useState } from 'react'
import { RefreshCw, Search, TrafficCone } from 'lucide-react'
import { FeedbackBanner } from '../components/FeedbackBanner'
import { ScopeToggle } from '../components/ScopeToggle'
import { SegmentStatusSelect } from '../components/SegmentStatusSelect'
import { StatusBadge } from '../components/StatusBadge'
import { StatusIcon } from '../components/StatusIcon'
import { Button } from '../components/ui/Button'
import { Page, PageHeader } from '../components/ui/PageHeader'
import { RelativeTime } from '../components/ui/RelativeTime'
import { EmptyState, ErrorState, RetryBanner, Skeleton } from '../components/ui/States'
import { SummaryStrip } from '../components/ui/SummaryStrip'
import { ROAD_STATUS_STYLES, ROAD_STATUSES, roadStatusStyle } from '../lib/roadStatus'
import { groupByWay, loadNamedSegments, segmentName, type NumberedSegment, type SegmentRow, type WayGroup } from '../lib/segments'
import { useLiveRefresh } from '../lib/liveContext'
import { useSegmentStatusChange, type SegmentTarget } from '../lib/useSegmentStatusChange'

/** Fixed row heights (h-10 road row, h-12 segment row), so content-visibility can reserve exact space. */
const ROAD_ROW_PX = 40
const SEGMENT_ROW_PX = 48

/**
 * Named road segments, grouped by the way they belong to. Every row is one
 * segment with its own status and its own action: changing a row calls
 * set_segment_status for that segment_id alone, never for the whole way.
 */
export function RoadsPage() {
  const [segments, setSegments] = useState<SegmentRow[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [reloadToken, setReloadToken] = useState(0)
  const [showOutOfScope, setShowOutOfScope] = useState(false)
  const [query, setQuery] = useState('')
  /** Roads entirely outside scope start collapsed when revealed; these are the ones opened. */
  const [expandedWays, setExpandedWays] = useState<Set<string>>(() => new Set())

  useEffect(() => {
    let cancelled = false
    loadNamedSegments()
      .then((next) => {
        if (cancelled) return
        setSegments(next)
        setLoadError(null)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setLoadError(err instanceof Error ? err.message : String(err))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [reloadToken])

  function reload() {
    setLoading(true)
    setReloadToken((n) => n + 1)
  }

  const statusChange = useSegmentStatusChange(async () => {
    setSegments(await loadNamedSegments())
  })

  // Another admin's change. A failed refresh keeps the rows on screen and says so.
  useLiveRefresh(async () => {
    try {
      setSegments(await loadNamedSegments())
      setLoadError(null)
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : String(err))
    }
  })

  // Numbered over each whole way, before filtering, so a segment keeps its
  // number whether or not the out-of-scope ones are showing.
  const groups = useMemo(() => groupByWay(segments ?? []), [segments])
  const counts = useMemo(() => {
    const all = segments ?? []
    const inScope = all.filter((s) => s.inScope)
    return {
      inScope: inScope.length,
      outOfScope: all.length - inScope.length,
      waysOutside: groups.filter((g) => g.segments.every((s) => !s.inScope)).length,
    }
  }, [segments, groups])

  const scoped = useMemo(
    () =>
      groups
        .map((g) => ({
          ...g,
          entirelyOutside: g.segments.every((s) => !s.inScope),
          segments: g.segments.filter((s) => showOutOfScope || s.inScope),
        }))
        .filter((g) => g.segments.length > 0),
    [groups, showOutOfScope],
  )
  const statusCounts = useMemo(() => {
    const c: Record<string, number> = {}
    for (const g of scoped) for (const s of g.segments) c[s.status] = (c[s.status] ?? 0) + 1
    return c
  }, [scoped])
  const needle = query.trim().toLowerCase()
  const visibleGroups = useMemo(
    () => (needle ? scoped.filter((g) => segmentName(g).toLowerCase().includes(needle) || g.way_id.toLowerCase().includes(needle)) : scoped),
    [scoped, needle],
  )

  const loaded = segments !== null

  return (
    <Page width="wide">
      <PageHeader
        title="Roads"
        description="Set the status of each named road segment. A change applies to that segment only, and every route sees it at once."
        actions={
          <Button variant="quiet" icon={RefreshCw} onClick={reload} pending={loading} pendingLabel="Reloading…">
            Reload
          </Button>
        }
      />

      {/* Tier 1: what is closed. */}
      <SummaryStrip
        label="Road segments by status"
        items={ROAD_STATUSES.map((s) => ({
          key: s,
          label: ROAD_STATUS_STYLES[s].label,
          value: loaded ? (statusCounts[s] ?? 0) : null,
          icon: <StatusIcon style={ROAD_STATUS_STYLES[s]} size={18} />,
        }))}
      >
        <p className="text-sm text-ink-muted">
          {loaded ? (
            <>
              <span className="tabular-nums">{scoped.length.toLocaleString()}</span> named roads
              {showOutOfScope ? ', all segments' : ' in Poblacion scope'}
            </>
          ) : (
            <Skeleton className="h-4 w-48" />
          )}
        </p>
      </SummaryStrip>

      {loadError &&
        (segments === null ? (
          <ErrorState title="Couldn't load the road segments" detail={loadError} onRetry={reload} retrying={loading} />
        ) : (
          <RetryBanner message={`Couldn’t refresh: ${loadError}. Showing what loaded earlier.`} onRetry={reload} retrying={loading} />
        ))}

      {statusChange.feedback && <FeedbackBanner feedback={statusChange.feedback} onDismiss={statusChange.dismissFeedback} />}

      {/* Tier 2: find a road, then its segments. */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="relative">
          <label htmlFor="road-search" className="sr-only">
            Search roads by name
          </label>
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-muted" />
          <input
            id="road-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search roads by name"
            className="h-10 w-80 rounded-control border border-line-strong bg-surface pl-8 pr-3 text-sm text-ink"
          />
        </div>
        {needle && loaded && (
          <p className="text-sm text-ink-muted" aria-live="polite">
            {visibleGroups.length} {visibleGroups.length === 1 ? 'road matches' : 'roads match'}
          </p>
        )}
        {counts.outOfScope > 0 && (
          <ScopeToggle checked={showOutOfScope} onChange={setShowOutOfScope}>
            Show {counts.outOfScope.toLocaleString()} segments outside Poblacion scope
            {counts.waysOutside > 0 && ` (including ${counts.waysOutside} roads entirely outside it)`}
          </ScopeToggle>
        )}
      </div>

      {segments === null ? (
        !loadError && <TableSkeleton />
      ) : visibleGroups.length === 0 ? (
        needle ? (
          <EmptyState
            icon={Search}
            title={`No roads match “${query.trim()}”`}
            description="Check the spelling, or search part of the name (for example “Locsin”). Unnamed roads are on the Overview map."
            action={<Button onClick={() => setQuery('')}>Clear search</Button>}
          />
        ) : (
          <EmptyState icon={TrafficCone} title="No named road segments to show" description="Turn on the scope toggle to include roads outside Poblacion." />
        )
      ) : (
        <div role="table" aria-label="Road segments" className="rounded-panel border border-line bg-surface">
          <div role="rowgroup" className="sticky top-0 z-10 rounded-t-panel bg-sunken">
            <TableHeader />
          </div>
          {visibleGroups.map((group) => (
            <WayRows
              key={group.way_id}
              group={group}
              collapsed={group.entirelyOutside && !expandedWays.has(group.way_id)}
              onToggleCollapsed={
                group.entirelyOutside
                  ? () =>
                      setExpandedWays((prev) => {
                        const next = new Set(prev)
                        if (next.has(group.way_id)) next.delete(group.way_id)
                        else next.add(group.way_id)
                        return next
                      })
                  : undefined
              }
              busySegmentId={statusChange.busySegmentId}
              onChangeStatus={statusChange.request}
            />
          ))}
        </div>
      )}

      {statusChange.confirmDialog}
    </Page>
  )
}

function TableHeader() {
  return (
    <div role="row" className="grid h-10 grid-cols-roads items-center gap-4 px-4 text-xs font-semibold text-ink-muted">
      <span role="columnheader">Segment</span>
      <span role="columnheader">Status</span>
      <span role="columnheader">Last updated</span>
      <span role="columnheader">Change status</span>
    </div>
  )
}

/**
 * One road: a header row, then one row per segment, as one rowgroup that
 * skips layout while off screen. A road entirely outside scope can be
 * collapsed to its header, so revealing the out-of-scope roads does not
 * render them all at once.
 */
function WayRows({
  group,
  collapsed,
  onToggleCollapsed,
  busySegmentId,
  onChangeStatus,
}: {
  group: WayGroup
  collapsed: boolean
  /** Only set for roads entirely outside scope. */
  onToggleCollapsed?: () => void
  busySegmentId: string | null
  onChangeStatus: ReturnType<typeof useSegmentStatusChange>['request']
}) {
  const total = group.segments[0]?.count ?? 0
  const notOpen = group.segments.filter((s) => s.status !== 'open').length
  const height = ROAD_ROW_PX + (collapsed ? 0 : group.segments.length * SEGMENT_ROW_PX)
  return (
    <div role="rowgroup" className="cv-auto border-t border-line" style={{ containIntrinsicSize: `auto ${height}px` }}>
      <div role="row" className="flex h-10 items-center gap-3 bg-canvas px-4">
        <span role="rowheader" className="flex min-w-0 items-center gap-3">
          <span className="truncate text-sm font-semibold text-ink">{segmentName(group)}</span>
          <span className="shrink-0 text-xs text-ink-muted">
            {group.segments.length === total ? `${total} segments` : `${group.segments.length} of ${total} shown`}
            {notOpen > 0 && `, ${notOpen} not open`}
            {onToggleCollapsed && ', outside scope'}
          </span>
          <span className="shrink-0 font-mono text-xs text-ink-muted">OSM {group.way_id}</span>
        </span>
        {onToggleCollapsed && (
          <Button size="sm" variant="quiet" className="ml-auto" onClick={onToggleCollapsed} aria-expanded={!collapsed}>
            {collapsed ? `Show ${group.segments.length} segments` : 'Hide segments'}
          </Button>
        )}
      </div>
      {!collapsed &&
        group.segments.map((segment) => (
          <SegmentRowView
            key={segment.segment_id}
            segment={segment}
            busy={busySegmentId === segment.segment_id}
            anyBusy={busySegmentId !== null}
            onChangeStatus={onChangeStatus}
          />
        ))}
    </div>
  )
}

function SegmentRowView({
  segment,
  busy,
  anyBusy,
  onChangeStatus,
}: {
  segment: NumberedSegment
  busy: boolean
  anyBusy: boolean
  onChangeStatus: ReturnType<typeof useSegmentStatusChange>['request']
}) {
  const target: SegmentTarget = {
    segment_id: segment.segment_id,
    label: `${segmentName(segment)}, segment ${segment.index} of ${segment.count}`,
  }
  return (
    <div
      role="row"
      aria-busy={busy}
      className={`grid h-12 grid-cols-roads items-center gap-4 border-t border-line px-4 hover:bg-canvas ${busy ? 'opacity-60' : ''}`}
    >
      <span role="cell" className="flex min-w-0 items-baseline gap-2 text-sm">
        <span className="font-medium text-ink">
          Segment {segment.index} of {segment.count}
        </span>
        <span className="truncate text-xs tabular-nums text-ink-muted">
          {segment.lengthMeters !== null && `${Math.round(segment.lengthMeters)} m`}
          {segment.lengthMeters !== null && !segment.inScope && ', '}
          {!segment.inScope && 'outside scope'}
        </span>
      </span>
      <span role="cell">
        <StatusBadge style={roadStatusStyle(segment.status)} />
      </span>
      <span role="cell" className="min-w-0 truncate text-sm">
        {segment.updated_at ? (
          <>
            <RelativeTime iso={segment.updated_at} className="text-ink" />
            <span className="text-ink-muted"> by {segment.updatedByName ?? 'an unknown admin'}</span>
          </>
        ) : (
          <span className="text-ink-muted">No active change on record</span>
        )}
      </span>
      <span role="cell">
        <SegmentStatusSelect
          id={`status-${segment.edge_id}`}
          label={`Change status for ${target.label}`}
          status={segment.status}
          disabled={anyBusy}
          onChange={(next) => onChangeStatus(target, segment.status, next)}
        />
      </span>
    </div>
  )
}

/** The table's shape while it loads: header, then road and segment rows at their real heights. */
function TableSkeleton() {
  return (
    <div role="status" className="rounded-panel border border-line bg-surface">
      <span className="sr-only">Loading road segments…</span>
      <div aria-hidden="true">
        <div className="rounded-t-panel bg-sunken">
          <TableHeader />
        </div>
        {[3, 2].map((n, g) => (
          <div key={g} className="border-t border-line">
            <div className="flex h-10 items-center bg-canvas px-4">
              <Skeleton className="h-4 w-48" />
            </div>
            {Array.from({ length: n }, (_, i) => (
              <div key={i} className="flex h-12 items-center border-t border-line px-4">
                <Skeleton className="h-4 w-full" />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

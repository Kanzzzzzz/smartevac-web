import { useEffect, useMemo, useState } from 'react'
import type { FeatureCollection, LineString, Point } from 'geojson'
import { Flame, Layers, Maximize2, Minimize2, RefreshCw } from 'lucide-react'
import { useAuth } from '../auth/authContext'
import { AttentionDrawer } from '../components/AttentionDrawer'
import { FeedbackBanner } from '../components/FeedbackBanner'
import { ScopeToggle } from '../components/ScopeToggle'
import { MapView } from '../components/MapView'
import { MapLegend } from '../components/MapLegend'
import { SegmentPanel } from '../components/SegmentPanel'
import { StatusSelect } from '../components/StatusSelect'
import { Spinner } from '../components/FullPageMessage'
import { Button } from '../components/ui/Button'
import { RelativeTime } from '../components/ui/RelativeTime'
import { ErrorState, RetryBanner, Skeleton } from '../components/ui/States'
import { loadMapData, type MapData } from '../lib/mapData'
import { incidentsToGeoJSON, type CenterProps, type IncidentProps, type RoadProps } from '../lib/geojson'
import { preferenceStore, usePreference } from '../lib/usePreference'
import { helpRequestsToGeoJSON, type HelpProps } from '../lib/helpRequests'
import { INCIDENT_NOTE_MAX, placeIncidentMarker } from '../lib/incidents'
import { useHelpRequestAction } from '../lib/useHelpRequestAction'
import { useHelpRequests } from '../lib/helpRequestsContext'
import { useLiveRefresh } from '../lib/liveContext'
import { useAdminAction } from '../lib/useAdminAction'
import { useFireMarkerActions } from '../lib/useFireMarkerActions'
import { useSegmentStatusChange } from '../lib/useSegmentStatusChange'

const NO_ROADS: FeatureCollection<LineString, RoadProps> = { type: 'FeatureCollection', features: [] }
const NO_MARKERS: FeatureCollection<Point, RoadProps> = { type: 'FeatureCollection', features: [] }
const NO_CENTERS: FeatureCollection<Point, CenterProps> = { type: 'FeatureCollection', features: [] }
const NO_INCIDENTS: FeatureCollection<Point, IncidentProps> = { type: 'FeatureCollection', features: [] }
const NO_HELP: FeatureCollection<Point, HelpProps> = { type: 'FeatureCollection', features: [] }

const MAP_STYLE_OPTIONS = [
  { value: 'standard', label: 'Standard map' },
  { value: 'night', label: 'Night map' },
  { value: 'satellite', label: 'Satellite' },
] as const

/** With no saved preference, the drawer starts open on screens this wide. */
const DRAWER_OPEN_MIN_WIDTH = 1600

/**
 * Keeps the previous object while `key` is unchanged, so a refresh that
 * brings back the same roads, centers or requests hands MapView (and the
 * visualizers) the very same object, and no GeoJSON is re-sent to the map.
 */
function useStable<T>(value: T, key: string): T {
  // React's "adjust state when a prop changes" pattern: compared during
  // render, keyed on the content rather than the object.
  const [kept, setKept] = useState({ key, value })
  if (kept.key !== key) {
    setKept({ key, value })
    return value
  }
  return kept.value
}

/** A list's content as a string for useStable; "loaded" even when empty, so [] never reads as "not loaded yet". */
function contentKey<T>(items: readonly T[] | null | undefined, part: (item: T) => string): string {
  return items ? `loaded:${items.map(part).join('|')}` : ''
}

export function OverviewPage() {
  const { profile } = useAuth()
  const isCommander = profile.status === 'ready' && profile.profile.role === 'commander'
  const [data, setData] = useState<MapData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [request, setRequest] = useState(0)
  /** Centers outside Poblacion are hidden by default, as in the Centers tab. */
  // Starts from the Map preference; the toolbar toggle changes this visit only.
  const [showOutOfScopeCenters, setShowOutOfScopeCenters] = useState(() => preferenceStore.get('showOutsideShelters'))
  /** Exactly one segment (or none). A click never selects a whole way. */
  const [selectedSegmentId, setSelectedSegmentId] = useState<string | null>(null)
  /** "Mark fire location" mode: map clicks pick a spot instead of selecting. */
  const [markMode, setMarkMode] = useState(false)
  const [draft, setDraft] = useState<{ lng: number; lat: number } | null>(null)
  const [note, setNote] = useState('')
  const [legendOpen, setLegendOpen] = useState(false)
  // The drawer's open state is a per-browser preference (null: decide by width).
  const [drawerPref, setDrawerPref] = usePreference('attentionDrawer')
  const drawerOpen = drawerPref === null ? window.innerWidth >= DRAWER_OPEN_MIN_WIDTH : drawerPref === 'open'
  const [clock] = usePreference('clock')
  // The basemap is its own preference, independent of the app theme.
  const [mapStyle, setMapStyle] = usePreference('mapStyle')
  // Where the map opens, read once: Poblacion, or the last saved position.
  const [initialView] = useState(() => (preferenceStore.get('mapStart') === 'last' ? preferenceStore.get('mapLastView') : null))
  /** "Focus map": every floating panel hidden except the zoom controls. */
  const [focus, setFocus] = useState(false)

  function setDrawerOpen(open: boolean) {
    setDrawerPref(open ? 'open' : 'closed')
  }

  useEffect(() => {
    let cancelled = false
    loadMapData()
      .then((next) => {
        if (cancelled) return
        setData(next)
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
  }, [request])

  function reload() {
    setLoading(true)
    setRequest((n) => n + 1)
  }

  // Same flow as the Roads list; afterwards reload the whole map from the
  // server so every segment's color comes from the database, not a guess.
  const statusChange = useSegmentStatusChange(async () => {
    setData(await loadMapData())
  })

  // Another admin's change: swap the data in place. The popup, the fire-pin
  // draft and the dialogs live in their own state and are not touched. A
  // failed refresh keeps the last good data and says so (stale-data banner).
  useLiveRefresh(async () => {
    try {
      setData(await loadMapData())
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  })

  // Placing a fire marker (any admin): confirm, call place_incident_marker,
  // then reload the map from the server.
  const incidentAction = useAdminAction(async () => {
    setData(await loadMapData())
  })
  // Clear / Notify from the drawer: the same flow as the Alerts tab.
  const fireActions = useFireMarkerActions(async () => {
    setData(await loadMapData())
  })

  // Help requests come from the dashboard's shared poll; the popup's and the
  // drawer's buttons use the same action flow as the Help tab.
  const help = useHelpRequests()
  const helpAction = useHelpRequestAction(help.refresh)
  const helpKey = contentKey(help.requests, (r) => `${r.request_id}:${r.status}:${r.note ?? ''}:${r.contact ?? ''}`)
  const helpRequests = useStable(help.requests, helpKey)
  const helpPoints = useMemo(() => (helpRequests ? helpRequestsToGeoJSON(helpRequests) : NO_HELP), [helpRequests])
  const newHelp = useMemo(
    () =>
      helpRequests
        ?.filter((r) => r.status === 'new')
        .sort((a, b) => new Date(a.receivedAt).getTime() - new Date(b.receivedAt).getTime()) ?? null,
    [helpRequests],
  )

  function startMarking() {
    setSelectedSegmentId(null)
    setDraft(null)
    setNote('')
    setMarkMode(true)
  }

  function stopMarking() {
    setMarkMode(false)
    setDraft(null)
    setNote('')
  }

  // Esc closes the nearest thing: marking mode, then the selection, then the
  // drawer. The confirm dialog handles Esc itself; the rail, the legend and
  // the drawer stop Esc pressed inside them.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== 'Escape' || document.querySelector('[role=alertdialog]')) return
      if (markMode) stopMarking()
      else if (selectedSegmentId) setSelectedSegmentId(null)
      else if (drawerOpen && !focus) setDrawerOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  })

  const trimmedNote = note.trim()
  const noteTooLong = trimmedNote.length > INCIDENT_NOTE_MAX

  function placeMarker() {
    if (!draft || noteTooLong) return
    const { lat, lng } = draft
    const where = `${lat.toFixed(5)}, ${lng.toFixed(5)}`
    incidentAction.request({
      key: 'incident:new',
      label: 'the fire marker',
      confirm: {
        title: 'Mark a fire at this location?',
        description: `At ${where}. It appears on this map and in the Alerts tab and is recorded in the audit log. It does not change any route, and residents’ phones do not show it yet.`,
        confirmLabel: 'Mark fire',
        pendingLabel: 'Marking…',
      },
      run: async () => {
        await placeIncidentMarker(lat, lng, trimmedNote || null)
        stopMarking()
        return `Fire marked at ${where}. Clear it from the Alerts tab when it is out.`
      },
    })
  }

  const selected = selectedSegmentId ? (data?.segments.get(selectedSegmentId) ?? null) : null

  // The map's inputs, each kept as the same object while its content is unchanged.
  const roadsKey = contentKey(data?.roads.features, (f) => `${f.properties.segment_id}:${f.properties.status}`)
  const roads = useStable(data?.roads ?? NO_ROADS, roadsKey)
  const roadMarkers = useStable(data?.roadMarkers ?? NO_MARKERS, roadsKey)
  const centersKey = contentKey(data?.centers.features, (f) => {
    const p = f.properties
    return `${p.center_id}:${p.status}:${p.current_occupancy}:${p.max_capacity}:${p.in_scope}:${p.is_shelter}:${f.geometry.coordinates.join(',')}`
  })
  const allCenters = useStable(data?.centers ?? null, centersKey)
  const incidentsKey = contentKey(data?.incidentList, (m) => `${m.marker_id}:${m.note ?? ''}:${m.createdByName ?? ''}`)
  const fires = useStable(data?.incidentList ?? null, incidentsKey)
  // Labels ("Fire reported at 3:42 PM") follow the clock preference.
  const incidents = useMemo(() => (fires ? incidentsToGeoJSON(fires, clock) : NO_INCIDENTS), [fires, clock])

  // Only designated shelters are drawn; the scope toggle then works on those.
  const shelters = useMemo(() => allCenters?.features.filter((f) => f.properties.is_shelter) ?? [], [allCenters])
  const centersShown = useMemo<FeatureCollection<Point, CenterProps>>(() => {
    if (!allCenters) return NO_CENTERS
    return { ...allCenters, features: shelters.filter((f) => showOutOfScopeCenters || f.properties.in_scope) }
  }, [allCenters, shelters, showOutOfScopeCenters])
  const centersOutside = useMemo(() => shelters.filter((f) => !f.properties.in_scope).length, [shelters])
  const hiddenNonShelters = useMemo(
    () => allCenters?.features.filter((f) => !f.properties.is_shelter && (showOutOfScopeCenters || f.properties.in_scope)).length ?? 0,
    [allCenters, showOutOfScopeCenters],
  )
  const shelterList = useMemo(() => (allCenters ? centersShown.features.map((f) => f.properties) : null), [allCenters, centersShown])
  const roadCounts = useMemo(() => (data ? countBy(roads.features.map((f) => f.properties.status)) : null), [data, roads])
  const draftPosition = useMemo<[number, number] | null>(() => (draft ? [draft.lng, draft.lat] : null), [draft])

  const drawerShown = drawerOpen && !focus

  return (
    <div className="relative min-h-0 flex-1 overflow-hidden" data-drawer={drawerShown ? 'open' : 'closed'}>
      <h1 className="sr-only">Overview</h1>
      {/* Remounted when the map style changes: the basemap and marker colors are chosen once per map. */}
      <MapView
        key={mapStyle}
        mapStyle={mapStyle}
        roads={roads}
        roadMarkers={roadMarkers}
        centers={centersShown}
        selectedSegmentId={selected ? selected.segment_id : null}
        onSelectSegment={setSelectedSegmentId}
        incidents={incidents}
        helpRequests={helpPoints}
        onHelpAction={(requestId, currentStatus, next) => helpAction.request({ request_id: requestId, status: currentStatus }, next)}
        markMode={markMode}
        draftIncident={draftPosition}
        onPickLocation={(lng, lat) => setDraft({ lng, lat })}
        initialView={initialView}
        onViewChange={(view) => preferenceStore.set('mapLastView', view)}
      />

      {/* Floating layer, 12px in from every edge. The toolbar row on top;
          below it three tracks that cannot overlap at any window size: the
          left column (mark or selection panel, then the legend at the
          bottom), the banner track, and the right gutter that the map
          controls, the drawer tab and (when open) the drawer occupy. */}
      <div className="pointer-events-none absolute inset-3 z-10 flex flex-col gap-3">
        {/* The toolbar row keeps the same right gutter as the tracks below, so
            at large text sizes it wraps instead of running under the zoom
            controls or the drawer. */}
        <div className="flex shrink-0 gap-3">
        <div
          role="toolbar"
          aria-label="Map tools"
          className="pointer-events-auto flex w-max min-w-0 max-w-full flex-wrap items-center gap-1 rounded-panel border border-line bg-surface p-1 shadow-raised"
        >
          {!focus && (
            <>
              <Button
                icon={Flame}
                variant={markMode ? 'primary' : 'quiet'}
                onClick={markMode ? stopMarking : startMarking}
                aria-pressed={markMode}
                disabled={!data}
              >
                {markMode ? 'Stop marking' : 'Mark fire location'}
              </Button>
              <Button variant="quiet" icon={RefreshCw} onClick={reload} pending={loading} pendingLabel="Reloading…">
                Reload
              </Button>
            </>
          )}
          <Button
            variant={focus ? 'primary' : 'quiet'}
            icon={focus ? Minimize2 : Maximize2}
            onClick={() => setFocus((f) => !f)}
            aria-pressed={focus}
            disabled={markMode}
            title={focus ? 'Bring the panels back' : 'Hide every panel except the zoom controls'}
          >
            {focus ? 'Show panels' : 'Focus map'}
          </Button>
          {!focus && (
            <span className="flex items-center gap-1 px-1">
              <Layers aria-hidden="true" className="h-4 w-4 text-ink-muted" strokeWidth={2} />
              <StatusSelect
                id="map-style"
                label="Map style"
                status={mapStyle}
                options={MAP_STYLE_OPTIONS}
                disabled={false}
                onChange={setMapStyle}
              />
            </span>
          )}
          {!focus && (
            <>
              <span aria-hidden="true" className="mx-1 h-6 border-l border-line" />
              {data ? (
                centersOutside > 0 && (
                  <ScopeToggle className="px-2" checked={showOutOfScopeCenters} onChange={setShowOutOfScopeCenters}>
                    Show {centersOutside} shelters outside Poblacion scope
                  </ScopeToggle>
                )
              ) : (
                <span className="px-2">
                  <Skeleton className="h-4 w-64" />
                </span>
              )}
            </>
          )}
        </div>
        <div aria-hidden="true" className="min-w-0 flex-1" />
        {drawerShown && <div aria-hidden="true" className="w-drawer shrink-0" />}
        <div aria-hidden="true" className="w-12 shrink-0" />
        </div>

        <div className="flex min-h-0 flex-1 gap-3">
          <div className="flex w-column min-w-0 shrink-0 flex-col gap-3">
            {!focus && markMode && (
              <section
                aria-label="Mark fire location"
                className="pointer-events-auto shrink-0 rounded-panel border border-line bg-surface p-4 shadow-raised"
              >
                <h2 className="text-lg font-semibold text-ink">Mark fire location</h2>
                {draft ? (
                  <>
                    <p className="mt-1 text-sm text-ink">
                      Pin at <span className="font-mono tabular-nums">{draft.lat.toFixed(5)}, {draft.lng.toFixed(5)}</span>. Click the map again to move it.
                    </p>
                    <label htmlFor="fire-note" className="mt-3 block text-sm font-semibold text-ink">
                      Note <span className="font-normal text-ink-muted">(optional)</span>
                    </label>
                    <textarea
                      id="fire-note"
                      rows={3}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="For example: house fire behind the plaza, BFP notified."
                      className="mt-1 block w-full rounded-control border border-line-strong bg-surface px-3 py-2 text-sm text-ink"
                    />
                    <p className={`mt-1 text-xs tabular-nums ${noteTooLong ? 'font-semibold text-status-blocked' : 'text-ink-muted'}`}>
                      {trimmedNote.length} / {INCIDENT_NOTE_MAX} characters{noteTooLong ? '. Too long: shorten the note to save it.' : ''}
                    </p>
                    <div className="mt-3 flex gap-2">
                      <Button
                        variant="primary"
                        onClick={placeMarker}
                        disabled={noteTooLong}
                        pending={incidentAction.busyKey !== null}
                        pendingLabel="Marking…"
                      >
                        Mark fire…
                      </Button>
                      <Button onClick={stopMarking}>Cancel</Button>
                    </div>
                  </>
                ) : (
                  <p className="mt-1 text-sm text-ink">
                    Click the map where the fire is. Roads and centers are not selected while marking. Press Esc or
                    &ldquo;Stop marking&rdquo; to leave.
                  </p>
                )}
                <p className="mt-3 text-xs text-ink-muted">Display only: routes are not changed.</p>
              </section>
            )}
            {!focus && selected && !markMode && (
              <div className="pointer-events-auto shrink-0">
                <SegmentPanel
                  segment={selected}
                  busy={statusChange.busySegmentId === selected.segment_id}
                  anyBusy={statusChange.busySegmentId !== null}
                  onChangeStatus={statusChange.request}
                  onClose={() => setSelectedSegmentId(null)}
                />
              </div>
            )}
            {/* The panel above keeps its height; the legend takes what is left and scrolls. */}
            {!focus && (
              <div className="pointer-events-auto mt-auto flex min-h-0 flex-col self-start">
                <MapLegend open={legendOpen} onOpenChange={setLegendOpen} />
              </div>
            )}
          </div>

          {/* Messages stay in the middle track, clear of the column and the right gutter. */}
          <div className="flex min-w-0 flex-1 flex-col items-center gap-2">
            {loading && !data && !error && (
              <div role="status" className="flex items-center gap-3 rounded-panel border border-line bg-surface px-4 py-2 text-sm text-ink shadow-raised">
                <Spinner className="h-4 w-4" />
                Loading roads and centers…
              </div>
            )}
            {error && !data && (
              <div className="pointer-events-auto w-full max-w-lg shadow-raised">
                <ErrorState title="Couldn't load the map data" detail={error} onRetry={reload} retrying={loading} />
              </div>
            )}
            {error && data && (
              <RetryBanner
                className="pointer-events-auto w-full max-w-lg shadow-raised"
                message={
                  <>
                    Couldn&rsquo;t refresh the map: {error}. Showing data from <RelativeTime iso={data.loadedAt.toISOString()} />.
                  </>
                }
                onRetry={reload}
                retrying={loading}
              />
            )}
            {data && (data.unplacedCenters.length > 0 || data.unplacedRoadSegments.length > 0) && (
              <div role="status" className="pointer-events-auto w-full max-w-lg rounded-panel border border-status-full bg-status-full-bg px-4 py-2 text-sm text-ink shadow-raised">
                Not drawn because their coordinates are missing (this points at a database problem):{' '}
                {data.unplacedCenters.length > 0 &&
                  `${data.unplacedCenters.length} center(s) (${data.unplacedCenters.map((c) => c.center_name ?? `#${c.center_id}`).join(', ')})`}
                {data.unplacedCenters.length > 0 && data.unplacedRoadSegments.length > 0 && '; '}
                {data.unplacedRoadSegments.length > 0 && `${data.unplacedRoadSegments.length} road segment(s)`}.
              </div>
            )}
            {statusChange.feedback && (
              <FeedbackBanner feedback={statusChange.feedback} onDismiss={statusChange.dismissFeedback} className="pointer-events-auto w-full max-w-lg shadow-raised" />
            )}
            {incidentAction.feedback && (
              <FeedbackBanner feedback={incidentAction.feedback} onDismiss={incidentAction.dismissFeedback} className="pointer-events-auto w-full max-w-lg shadow-raised" />
            )}
            {helpAction.feedback && (
              <FeedbackBanner feedback={helpAction.feedback} onDismiss={helpAction.dismissFeedback} className="pointer-events-auto w-full max-w-lg shadow-raised" />
            )}
            {fireActions.feedback && (
              <FeedbackBanner feedback={fireActions.feedback} onDismiss={fireActions.dismissFeedback} className="pointer-events-auto w-full max-w-lg shadow-raised" />
            )}
          </div>

          {/* The right gutter: the drawer when it is open, and the zoom controls and drawer tab beside it. */}
          {drawerShown && <div aria-hidden="true" className="w-drawer shrink-0" />}
          <div aria-hidden="true" className="w-12 shrink-0" />
        </div>
      </div>

      {/* Hidden, not unmounted, in Focus map: its lists stay loaded. */}
      <AttentionDrawer
          concealed={focus}
          open={drawerOpen}
          onOpenChange={setDrawerOpen}
          help={helpRequests}
          newHelp={newHelp}
          helpBusyKey={helpAction.busyKey}
          onHelpAction={helpAction.request}
          fires={fires}
          fireActions={fireActions}
          isCommander={isCommander}
          shelters={shelterList}
          hiddenNonShelters={hiddenNonShelters}
          roadCounts={roadCounts}
          totalSegments={data ? roads.features.length : null}
        />

      {statusChange.confirmDialog}
      {incidentAction.confirmDialog}
      {helpAction.confirmDialog}
      {fireActions.confirmDialog}
    </div>
  )
}

function countBy(values: string[]): Record<string, number> {
  const counts: Record<string, number> = {}
  for (const value of values) counts[value] = (counts[value] ?? 0) + 1
  return counts
}

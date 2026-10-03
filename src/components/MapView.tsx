import { useEffect, useRef, useState } from 'react'
import {
  Map as MapLibreMap,
  NavigationControl,
  Popup,
  ScaleControl,
  setWorkerUrl,
  type ExpressionSpecification,
  type FilterSpecification,
  type GeoJSONSource,
  type MapGeoJSONFeature,
  type PointLike,
  type StyleSpecification,
} from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
// MapLibre 6 finds its worker relative to its own file, which breaks once Vite
// pre-bundles the library ("Worker failed to load"). Let Vite bundle the
// worker (with the shared chunk it imports) and hand MapLibre that URL.
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import type { FeatureCollection, LineString, Point } from 'geojson'
import type { CenterProps, IncidentProps, RoadProps } from '../lib/geojson'
import type { MapViewPref } from '../lib/preferences'
import { HAZARD_ICON_PATHS } from '../lib/disaster'
import {
  accuracyLabel,
  ageLabel,
  helpActionsFor,
  helpStatusStyle,
  type HelpProps,
  type HelpStatus,
} from '../lib/helpRequests'
import { CENTER_STATUSES, STATUS_STYLES, UNKNOWN_STATUS_STYLE, statusStyle } from '../lib/centerStatus'
import {
  ROAD_STATUSES,
  ROAD_STATUS_STYLES,
  UNKNOWN_ROAD_STATUS_STYLE,
} from '../lib/roadStatus'
import { GLYPH_PATHS, ICON_VIEWBOX, SHAPE_PATHS, type StatusStyle } from '../lib/statusIcon'
import { STATUS_COLORS } from '../theme/tokens'
import { LIBERTY_URL, nightStyle, satelliteStyle, type MapStyleName, type StyleJson } from '../theme/mapStyles'
import { satelliteImagery } from '../lib/satelliteImagery'
import { mapPalette, type MapPalette } from '../theme/mapPalette'
import { statusCss } from '../theme/statusCss'
import { buttonClass } from './ui/buttonClass'

setWorkerUrl(maplibreWorkerUrl)

// OpenFreeMap: free vector tiles, no API key. The basemap (mapStyles.ts) and
// every color our layers use (mapPalette.ts) follow the Map style preference.

/**
 * Poblacion, Janiuay. MapLibre wants [LONGITUDE, LATITUDE], the reverse of the
 * lat, lng order used everywhere else in this project (10.9500504 N, 122.5028526 E).
 */
const POBLACION_LNG_LAT: [number, number] = [122.5028526, 10.9500504]
const INITIAL_ZOOM = 15

const ROADS_SOURCE = 'roads'
const ROAD_MARKERS_SOURCE = 'road-markers'
const CENTERS_SOURCE = 'centers'
const ROADS_SELECTED_LAYER = 'roads-selected'
const ROADS_LAYER = 'roads-line'
const ROADS_HIT_LAYER = 'roads-hit'
const ROAD_MARKERS_LAYER = 'road-markers-symbol'
const CENTERS_LAYER = 'centers-symbol'
const INCIDENTS_SOURCE = 'incidents'
const INCIDENT_DRAFT_SOURCE = 'incident-draft'
const INCIDENTS_LAYER = 'incidents-symbol'
const INCIDENT_DRAFT_LAYER = 'incident-draft-symbol'
const HELP_SOURCE = 'help-requests'
const HELP_LAYER = 'help-symbol'
/** Help request: a hexagon with "SOS" in the help color. No other marker is a hexagon or carries text. */
const HELP_HEX = STATUS_COLORS.help
/** Fire marker: a disc with a flame in the blocked color (draft: hollow, dashed). */
const FIRE_HEX = STATUS_COLORS.blocked
/** Invisible click target around each road, so a 3px line is not a 3px target. */
const ROAD_HIT_WIDTH_PX = 16

/** Icon size on screen in CSS pixels; drawn at 2x for sharp high-DPI rendering. */
const ICON_CSS_PX = 30
const ICON_PIXEL_RATIO = 2

interface MapViewProps {
  roads: FeatureCollection<LineString, RoadProps>
  roadMarkers: FeatureCollection<Point, RoadProps>
  centers: FeatureCollection<Point, CenterProps>
  selectedSegmentId: string | null
  /** Called with exactly one segment_id (or null to clear), never a whole way. */
  onSelectSegment: (segmentId: string | null) => void
  /** Active fire markers. */
  incidents: FeatureCollection<Point, IncidentProps>
  /** Open help requests (new, acknowledged, responding). */
  helpRequests: FeatureCollection<Point, HelpProps>
  /** A status button in a help request's popup; the page confirms and saves. */
  onHelpAction: (requestId: string, currentStatus: string, next: HelpStatus) => void
  /** "Mark fire location" mode: a click picks a location instead of selecting anything. */
  markMode: boolean
  /** The unsaved pin, [lng, lat], while a new marker is being placed. */
  draftIncident: [number, number] | null
  onPickLocation: (lng: number, lat: number) => void
  /** Where the map opens (read once); Poblacion when null. */
  initialView?: MapViewPref | null
  /** The view after each move, so it can be saved as "last position". */
  onViewChange?: (view: MapViewPref) => void
  /** The basemap (Standard, Night, Satellite), read once: remount the map (key) to change it. */
  mapStyle?: MapStyleName
}

export function MapView({
  roads,
  roadMarkers,
  centers,
  selectedSegmentId,
  onSelectSegment,
  incidents,
  helpRequests,
  onHelpAction,
  markMode,
  draftIncident,
  onPickLocation,
  initialView = null,
  onViewChange,
  mapStyle = 'standard',
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MapLibreMap | null>(null)
  const popupRef = useRef<Popup | null>(null)
  const [ready, setReady] = useState(false)
  const [mapError, setMapError] = useState(false)
  // The click handler is registered once; read the latest callback through a ref.
  const onSelectRef = useRef(onSelectSegment)
  const onPickRef = useRef(onPickLocation)
  const markModeRef = useRef(markMode)
  const onHelpActionRef = useRef(onHelpAction)
  const onViewChangeRef = useRef(onViewChange)
  const initialViewRef = useRef(initialView)
  const mapStyleRef = useRef(mapStyle)
  /** The help request whose popup is open, so a refresh can close a stale one. */
  const helpPopupRef = useRef<{ id: string; status: string } | null>(null)
  useEffect(() => {
    onSelectRef.current = onSelectSegment
    onPickRef.current = onPickLocation
    markModeRef.current = markMode
    onHelpActionRef.current = onHelpAction
    onViewChangeRef.current = onViewChange
  })

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const name = mapStyleRef.current
    let cancelled = false
    let teardown: (() => void) | undefined

    // Standard loads Liberty as it is; Night and Satellite are built from it.
    const styleReady: Promise<string | StyleSpecification> =
      name === 'standard'
        ? Promise.resolve(LIBERTY_URL)
        : fetch(LIBERTY_URL)
            .then((res) => {
              if (!res.ok) throw new Error(`Map style answered ${res.status}`)
              return res.json() as Promise<StyleJson>
            })
            .then(async (liberty) => (name === 'night' ? nightStyle(liberty) : satelliteStyle(liberty, (await satelliteImagery()).source)) as unknown as StyleSpecification)
    styleReady
      .then((style) => {
        if (!cancelled) teardown = create(container, style)
      })
      .catch((err: unknown) => {
        console.error('Map style failed to load', err)
        if (!cancelled) setMapError(true)
      })
    return () => {
      cancelled = true
      teardown?.()
    }

    function create(container: HTMLDivElement, style: string | StyleSpecification): () => void {
      const palette = mapPalette(name)
      const map = new MapLibreMap({
        container,
        style,
        center: initialViewRef.current ? [initialViewRef.current.lng, initialViewRef.current.lat] : POBLACION_LNG_LAT,
        zoom: initialViewRef.current?.zoom ?? INITIAL_ZOOM,
      })
      // The view after each move: reported (rounded) and mirrored on the
      // container as data-view="lng,lat,zoom" for diagnostics and tests.
      const reportView = () => {
        const c = map.getCenter()
        const view = { lng: Number(c.lng.toFixed(6)), lat: Number(c.lat.toFixed(6)), zoom: Number(map.getZoom().toFixed(2)) }
        container.dataset.view = `${view.lng},${view.lat},${view.zoom}`
        onViewChangeRef.current?.(view)
      }
      map.on('moveend', reportView)
      map.once('load', reportView)
      mapRef.current = map
      map.addControl(new NavigationControl({ visualizePitch: false }), 'top-right')
      map.addControl(new ScaleControl({ unit: 'metric' }), 'bottom-right')

      let loaded = false
      map.on('load', () => {
        loaded = true
        addStatusIcons(map, palette)
        addLayers(map, palette)
        setReady(true)
      })
      map.on('error', (event) => {
        console.error('MapLibre error', event.error)
        // A failed tile carries a sourceId and is survivable. Anything else
        // before 'load' (style fetch, worker start-up) means nothing will draw.
        if (!loaded && !('sourceId' in event)) setMapError(true)
      })

      const popup = new Popup({ closeButton: true, maxWidth: '280px', offset: 16 })
      popupRef.current = popup
      popup.on('close', () => {
        helpPopupRef.current = null
      })

      // One handler, in priority order, so a click lands on exactly one thing.
      // In "mark fire location" mode a click only picks a location: it never
      // selects a segment or opens a center. Otherwise: a center, else a fire
      // marker, else one road segment, else empty map (clears selection).
      map.on('click', (event) => {
        // Layers are added on 'load'; a click before then has nothing to hit.
        if (!map.getLayer(CENTERS_LAYER)) return
        if (markModeRef.current) {
          popup.remove()
          onPickRef.current(event.lngLat.lng, event.lngLat.lat)
          return
        }
        const [center] = map.queryRenderedFeatures(event.point, { layers: [CENTERS_LAYER] })
        if (center && center.geometry.type === 'Point') {
          popup
            .setLngLat(center.geometry.coordinates as [number, number])
            .setDOMContent(centerPopupContent(center.properties as CenterProps))
            .addTo(map)
          return
        }
        // A help request, only where no center was hit: centers keep their clicks.
        const [help] = map.queryRenderedFeatures(event.point, { layers: [HELP_LAYER] })
        if (help && help.geometry.type === 'Point') {
          const props = help.properties as unknown as HelpProps
          popup
            .setLngLat(help.geometry.coordinates as [number, number])
            .setDOMContent(
              helpPopupContent(props, (next) => {
                popup.remove()
                onHelpActionRef.current(props.request_id, props.status, next)
              }),
            )
            .addTo(map)
          helpPopupRef.current = { id: props.request_id, status: props.status }
          return
        }
        const [incident] = map.queryRenderedFeatures(event.point, { layers: [INCIDENTS_LAYER] })
        if (incident && incident.geometry.type === 'Point') {
          popup
            .setLngLat(incident.geometry.coordinates as [number, number])
            .setDOMContent(incidentPopupContent(incident.properties as IncidentProps))
            .addTo(map)
          return
        }
        onSelectRef.current(segmentAt(map, event.point))
      })

      const clickable = [CENTERS_LAYER, HELP_LAYER, INCIDENTS_LAYER, ROAD_MARKERS_LAYER, ROADS_HIT_LAYER]
      map.on('mousemove', (event) => {
        if (!map.getLayer(ROADS_HIT_LAYER)) return
        if (markModeRef.current) {
          map.getCanvas().style.cursor = 'crosshair'
          return
        }
        const hit = map.queryRenderedFeatures(event.point, { layers: clickable }).length > 0
        map.getCanvas().style.cursor = hit ? 'pointer' : ''
      })

      return () => {
        popup.remove()
        map.remove()
        mapRef.current = null
        popupRef.current = null
        setReady(false)
      }
    }
  }, [])

  useEffect(() => {
    if (!ready) return
    mapRef.current?.getSource<GeoJSONSource>(ROADS_SOURCE)?.setData(roads)
  }, [ready, roads])

  useEffect(() => {
    if (!ready) return
    mapRef.current?.getSource<GeoJSONSource>(ROAD_MARKERS_SOURCE)?.setData(roadMarkers)
  }, [ready, roadMarkers])

  useEffect(() => {
    if (!ready) return
    mapRef.current?.setFilter(ROADS_SELECTED_LAYER, selectedFilter(selectedSegmentId))
  }, [ready, selectedSegmentId])

  useEffect(() => {
    if (!ready) return
    mapRef.current?.getSource<GeoJSONSource>(CENTERS_SOURCE)?.setData(centers)
  }, [ready, centers])

  useEffect(() => {
    if (!ready) return
    mapRef.current?.getSource<GeoJSONSource>(INCIDENTS_SOURCE)?.setData(incidents)
  }, [ready, incidents])

  useEffect(() => {
    if (!ready) return
    mapRef.current?.getSource<GeoJSONSource>(HELP_SOURCE)?.setData(helpRequests)
    // The poll replaces the data every 10 s; only a popup whose request has
    // changed status or closed is stale and closed.
    const open = helpPopupRef.current
    if (open) {
      const now = helpRequests.features.find((f) => f.properties.request_id === open.id)
      if (!now || now.properties.status !== open.status) popupRef.current?.remove()
    }
  }, [ready, helpRequests])

  useEffect(() => {
    if (!ready) return
    mapRef.current?.getSource<GeoJSONSource>(INCIDENT_DRAFT_SOURCE)?.setData({
      type: 'FeatureCollection',
      features: draftIncident ? [{ type: 'Feature', geometry: { type: 'Point', coordinates: draftIncident }, properties: {} }] : [],
    })
  }, [ready, draftIncident])

  useEffect(() => {
    const map = mapRef.current
    if (!ready || !map) return
    map.getCanvas().style.cursor = markMode ? 'crosshair' : ''
    // An open center or fire popup would hide where the pin lands.
    if (markMode) popupRef.current?.remove()
  }, [ready, markMode])

  return (
    <div className="absolute inset-0">
      <div
        ref={containerRef}
        className="h-full w-full"
        role="region"
        aria-label="Map of Poblacion roads and evacuation centers"
      />
      {mapError && (
        <div
          role="alert"
          className="absolute inset-x-4 top-4 mx-auto max-w-md rounded-panel border border-status-blocked bg-status-blocked-bg p-3 text-sm text-ink shadow-raised"
        >
          The map couldn&rsquo;t load, so roads and centers can&rsquo;t be drawn. Check the
          internet connection, then reload the page.
        </div>
      )}
    </div>
  )
}

/** Non-open segments draw 1.6x wider so a closure stands out. */
const STATUS_WIDTH_SCALE: ExpressionSpecification = ['case', ['==', ['get', 'status'], 'open'], 1, 1.6]

/**
 * Road width by zoom, scaled per segment by status, plus `extra` pixels (the
 * selection casing). The zoom interpolation has to be the outermost
 * expression: MapLibre rejects a zoom `interpolate` nested inside a `case`,
 * so the status goes into each stop's value instead.
 */
function roadWidth(extra = 0): ExpressionSpecification {
  const stop = (base: number): ExpressionSpecification => ['+', ['*', base, STATUS_WIDTH_SCALE], extra]
  return ['interpolate', ['exponential', 1.5], ['zoom'], 12, stop(1), 15, stop(3), 18, stop(8)]
}

function selectedFilter(segmentId: string | null): FilterSpecification {
  return ['==', ['get', 'segment_id'], segmentId ?? '']
}

function addLayers(map: MapLibreMap, p: MapPalette) {
  const empty = { type: 'FeatureCollection' as const, features: [] }
  map.addSource(ROADS_SOURCE, { type: 'geojson', data: empty })
  map.addSource(ROAD_MARKERS_SOURCE, { type: 'geojson', data: empty })
  map.addSource(CENTERS_SOURCE, { type: 'geojson', data: empty })
  map.addSource(INCIDENTS_SOURCE, { type: 'geojson', data: empty })
  map.addSource(INCIDENT_DRAFT_SOURCE, { type: 'geojson', data: empty })
  map.addSource(HELP_SOURCE, { type: 'geojson', data: empty })

  const isOpen: ExpressionSpecification = ['==', ['get', 'status'], 'open']

  // Selection casing, drawn under the road itself.
  map.addLayer({
    id: ROADS_SELECTED_LAYER,
    type: 'line',
    source: ROADS_SOURCE,
    filter: selectedFilter(null),
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': p.selectedRoad,
      'line-width': roadWidth(8),
    },
  })

  map.addLayer({
    id: ROADS_LAYER,
    type: 'line',
    source: ROADS_SOURCE,
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': roadMatch((s) => p.status(s.color), p.openRoad),
      'line-opacity': ['case', isOpen, 0.75, 1],
      'line-width': roadWidth(),
    },
  })

  map.addLayer({
    id: ROADS_HIT_LAYER,
    type: 'line',
    source: ROADS_SOURCE,
    paint: { 'line-color': 'rgba(0,0,0,0)', 'line-width': ROAD_HIT_WIDTH_PX },
  })

  // A status icon at the midpoint of every non-open segment: its status is
  // never carried by line color alone.
  map.addLayer({
    id: ROAD_MARKERS_LAYER,
    type: 'symbol',
    source: ROAD_MARKERS_SOURCE,
    layout: {
      'icon-image': roadMatch((_, key) => `road-${key}`, 'road-unknown'),
      'icon-size': 0.8,
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
    },
  })

  map.addLayer({
    id: CENTERS_LAYER,
    type: 'symbol',
    source: CENTERS_SOURCE,
    layout: {
      'icon-image': byStatus((_, key) => iconId(key)),
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
      // Name on the first line, the status word (in its status color) on the
      // second. The label hides where labels collide; the icon never does,
      // and its shape and glyph carry the status on their own.
      'text-field': [
        'format',
        ['get', 'center_name'],
        {},
        '\n',
        {},
        byStatus((s) => s.label),
        {
          'font-scale': 0.85,
          'text-font': ['literal', ['Noto Sans Bold']],
          'text-color': byStatus((s) => p.status(s.color)),
        },
      ],
      'text-font': ['Noto Sans Regular'],
      'text-size': 13,
      'text-anchor': 'top',
      'text-offset': [0, 1.2],
      'text-max-width': 12,
      'text-optional': true,
    },
    paint: {
      'text-color': p.text,
      'text-halo-color': p.halo,
      'text-halo-width': 1.6,
    },
  })

  // Fire markers: a flame icon and "Fire reported at <time>". Never color alone.
  map.addLayer({
    id: INCIDENTS_LAYER,
    type: 'symbol',
    source: INCIDENTS_SOURCE,
    layout: {
      'icon-image': 'incident-fire',
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
      'text-field': ['get', 'label'],
      'text-font': ['Noto Sans Bold'],
      'text-size': 12,
      'text-anchor': 'top',
      'text-offset': [0, 1.3],
      'text-optional': true,
    },
    paint: { 'text-color': p.status(FIRE_HEX), 'text-halo-color': p.halo, 'text-halo-width': 1.8 },
  })

  // Open help requests: an SOS hexagon and "Help needed: <tag> (<status>)".
  // Added after the fire markers so it draws above them, but a click still
  // tries centers first (see the click handler).
  map.addLayer({
    id: HELP_LAYER,
    type: 'symbol',
    source: HELP_SOURCE,
    layout: {
      'icon-image': 'help-request',
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
      'text-field': ['get', 'label'],
      'text-font': ['Noto Sans Bold'],
      'text-size': 12,
      'text-anchor': 'top',
      'text-offset': [0, 1.3],
      'text-optional': true,
    },
    paint: { 'text-color': p.status(HELP_HEX), 'text-halo-color': p.halo, 'text-halo-width': 1.8 },
  })

  // The unsaved pin while a commander or operator is placing a marker.
  map.addLayer({
    id: INCIDENT_DRAFT_LAYER,
    type: 'symbol',
    source: INCIDENT_DRAFT_SOURCE,
    layout: {
      'icon-image': 'incident-draft',
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
      'text-field': 'New fire marker (not saved)',
      'text-font': ['Noto Sans Italic'],
      'text-size': 12,
      'text-anchor': 'top',
      'text-offset': [0, 1.3],
      'text-allow-overlap': true,
    },
    paint: { 'text-color': p.text, 'text-halo-color': p.halo, 'text-halo-width': 1.8 },
  })
}

/** A `match` on the feature's `status` property over one status vocabulary. */
function matchStatus(
  statuses: readonly string[],
  styles: Record<string, StatusStyle>,
  pick: (style: StatusStyle, key: string) => string,
  fallback: string,
): ExpressionSpecification {
  const cases = statuses.flatMap((status) => [status, pick(styles[status], status)])
  // The spec's tuple type cannot describe a spread of label/value pairs, so
  // the shape is checked by MapLibre at runtime instead of by TypeScript.
  return ['match', ['get', 'status'], ...cases, fallback] as unknown as ExpressionSpecification
}

/** Evacuation center statuses (open/full/closed). */
function byStatus(pick: (style: StatusStyle, key: string) => string): ExpressionSpecification {
  return matchStatus(CENTER_STATUSES, STATUS_STYLES, pick, pick(UNKNOWN_STATUS_STYLE, 'unknown'))
}

/** Road segment statuses (open/blocked/flooded/damaged). */
function roadMatch(
  pick: (style: StatusStyle, key: string) => string,
  openValue?: string,
): ExpressionSpecification {
  const styles = openValue
    ? { ...ROAD_STATUS_STYLES, open: { ...ROAD_STATUS_STYLES.open, color: openValue } }
    : ROAD_STATUS_STYLES
  return matchStatus(ROAD_STATUSES, styles, pick, pick(UNKNOWN_ROAD_STATUS_STYLE, 'unknown'))
}

function iconId(statusKey: string) {
  return `center-${statusKey}`
}

function addStatusIcons(map: MapLibreMap, p: MapPalette) {
  const entries: [string, StatusStyle][] = [
    ...CENTER_STATUSES.map((s) => [iconId(s), STATUS_STYLES[s]] as [string, StatusStyle]),
    [iconId('unknown'), UNKNOWN_STATUS_STYLE],
    ...ROAD_STATUSES.map((s) => [`road-${s}`, ROAD_STATUS_STYLES[s]] as [string, StatusStyle]),
    ['road-unknown', UNKNOWN_ROAD_STATUS_STYLE],
  ]
  for (const [id, style] of entries) {
    if (!map.hasImage(id)) {
      map.addImage(id, drawStatusIcon(style, p), { pixelRatio: ICON_PIXEL_RATIO })
    }
  }
  if (!map.hasImage('help-request')) map.addImage('help-request', drawHelpIcon(p), { pixelRatio: ICON_PIXEL_RATIO })
  if (!map.hasImage('incident-fire')) map.addImage('incident-fire', drawIncidentIcon(false, p), { pixelRatio: ICON_PIXEL_RATIO })
  if (!map.hasImage('incident-draft')) map.addImage('incident-draft', drawIncidentIcon(true, p), { pixelRatio: ICON_PIXEL_RATIO })
}

/**
 * The single segment under a click. A status marker wins (it sits on its
 * segment). Otherwise, of the road lines within the hit width, the one
 * geometrically nearest the click in screen pixels — so at an intersection
 * the click still resolves to one physical stretch, never to every segment
 * nearby and never to a whole way.
 */
function segmentAt(map: MapLibreMap, point: { x: number; y: number }): string | null {
  const [marker] = map.queryRenderedFeatures(point as PointLike, { layers: [ROAD_MARKERS_LAYER] })
  const markerId = marker?.properties?.segment_id
  if (typeof markerId === 'string') return markerId

  let best: { id: string; distance: number } | null = null
  for (const feature of map.queryRenderedFeatures(point as PointLike, { layers: [ROADS_HIT_LAYER] })) {
    const id = feature.properties?.segment_id
    if (typeof id !== 'string') continue
    for (const line of linesOf(feature)) {
      for (let i = 0; i + 1 < line.length; i++) {
        const a = map.project(line[i] as [number, number])
        const b = map.project(line[i + 1] as [number, number])
        const distance = distanceToSegment(point, a, b)
        if (!best || distance < best.distance) best = { id, distance }
      }
    }
  }
  return best?.id ?? null
}

/** A rendered feature can come back split across tiles as a MultiLineString. */
function linesOf(feature: MapGeoJSONFeature): number[][][] {
  const g = feature.geometry
  if (g.type === 'LineString') return [g.coordinates]
  if (g.type === 'MultiLineString') return g.coordinates
  return []
}

function distanceToSegment(
  p: { x: number; y: number },
  a: { x: number; y: number },
  b: { x: number; y: number },
): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const lengthSq = dx * dx + dy * dy
  const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSq))
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy))
}

/** Rasterises the same SVG paths the legend uses (see StatusIcon). */
function drawStatusIcon(style: StatusStyle, p: MapPalette): ImageData {
  const size = ICON_CSS_PX * ICON_PIXEL_RATIO
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D is not available')
  ctx.scale(size / ICON_VIEWBOX, size / ICON_VIEWBOX)

  const shape = new Path2D(SHAPE_PATHS[style.shape])
  ctx.fillStyle = p.status(style.color)
  ctx.fill(shape)
  ctx.strokeStyle = p.outline
  ctx.lineWidth = 1.5
  ctx.stroke(shape)

  ctx.strokeStyle = p.onStatus
  ctx.lineWidth = 2.4
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.stroke(new Path2D(GLYPH_PATHS[style.glyph]))

  return ctx.getImageData(0, 0, size, size)
}

/** Built with textContent, never innerHTML: center names come from the database. */
function centerPopupContent(p: CenterProps): HTMLElement {
  const style = statusStyle(p.status)
  const root = document.createElement('div')
  root.className = 'space-y-1 pr-4 text-sm text-ink'

  const name = document.createElement('p')
  name.className = 'font-semibold text-ink'
  name.textContent = p.center_name

  const status = document.createElement('p')
  status.append('Status: ')
  const statusLabel = document.createElement('strong')
  statusLabel.style.color = statusCss(style.color)
  statusLabel.textContent = style.label
  status.append(statusLabel)

  const occupancy = document.createElement('p')
  occupancy.className = 'tabular-nums'
  occupancy.textContent = `Occupancy: ${p.current_occupancy} / ${p.max_capacity} people`

  root.append(name, status, occupancy)
  return root
}

/** The flame marker: a disc with the fire hazard's flame outline (draft: hollow and dashed). */
function drawIncidentIcon(draft: boolean, p: MapPalette): ImageData {
  const fire = p.status(FIRE_HEX)
  const size = ICON_CSS_PX * ICON_PIXEL_RATIO
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D is not available')
  ctx.scale(size / ICON_VIEWBOX, size / ICON_VIEWBOX)

  const disc = new Path2D('M12 1.5a10.5 10.5 0 1 0 0 21a10.5 10.5 0 1 0 0-21z')
  ctx.fillStyle = draft ? p.outline : fire
  ctx.fill(disc)
  ctx.strokeStyle = draft ? fire : p.outline
  ctx.lineWidth = draft ? 1.8 : 1.5
  if (draft) ctx.setLineDash([2.2, 1.6])
  ctx.stroke(disc)
  ctx.setLineDash([])

  // The flame, shrunk to sit inside the disc.
  ctx.translate(12, 12.4)
  ctx.scale(0.62, 0.62)
  ctx.translate(-12, -12)
  ctx.strokeStyle = draft ? fire : p.onStatus
  ctx.lineWidth = 2.6
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.stroke(new Path2D(HAZARD_ICON_PATHS.fire))

  return ctx.getImageData(0, 0, size, size)
}

/** Built with textContent, never innerHTML: notes and names come from the database. */
function incidentPopupContent(p: IncidentProps): HTMLElement {
  const root = document.createElement('div')
  root.className = 'space-y-1 pr-4 text-sm text-ink'
  const title = document.createElement('p')
  title.className = 'font-semibold text-ink'
  title.textContent = p.label
  const note = document.createElement('p')
  note.textContent = p.note ?? 'No note.'
  if (!p.note) note.className = 'italic text-ink-muted'
  const by = document.createElement('p')
  by.className = 'text-xs text-ink-muted'
  by.textContent = `Marked by ${p.created_by_name ?? 'an admin'}. Clear it from the Alerts tab.`
  root.append(title, note, by)
  return root
}

/** The help request marker: a hexagon with "SOS" in white. */
function drawHelpIcon(p: MapPalette): ImageData {
  const size = ICON_CSS_PX * ICON_PIXEL_RATIO
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D is not available')
  ctx.scale(size / ICON_VIEWBOX, size / ICON_VIEWBOX)

  const hexagon = new Path2D('M12 1.4 21.2 6.7v10.6L12 22.6 2.8 17.3V6.7z')
  ctx.fillStyle = p.status(HELP_HEX)
  ctx.fill(hexagon)
  ctx.strokeStyle = p.outline
  ctx.lineWidth = 1.5
  ctx.lineJoin = 'round'
  ctx.stroke(hexagon)

  ctx.fillStyle = p.onStatus
  ctx.font = 'bold 8.6px sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('SOS', 12, 12.6)

  return ctx.getImageData(0, 0, size, size)
}

/**
 * Built with textContent, never innerHTML: notes and contacts come from
 * residents. The buttons are the same actions as the Help tab; `onAction`
 * hands the choice to the page, which confirms and saves.
 */
function helpPopupContent(p: HelpProps, onAction: (next: HelpStatus) => void): HTMLElement {
  const style = helpStatusStyle(p.status)
  const root = document.createElement('div')
  root.className = 'space-y-1 pr-4 text-sm text-ink'

  const title = document.createElement('p')
  title.className = 'font-semibold text-ink'
  title.textContent = p.label

  const status = document.createElement('p')
  status.append('Status: ')
  const statusLabel = document.createElement('strong')
  statusLabel.style.color = statusCss(style.color)
  statusLabel.textContent = style.label
  status.append(statusLabel, `, received ${ageLabel(p.receivedAt)}`)

  const note = document.createElement('p')
  note.textContent = p.note ?? 'No note.'
  if (!p.note) note.className = 'italic text-ink-muted'

  const contact = document.createElement('p')
  contact.textContent = `Contact: ${p.contact ?? 'none given'}`

  const where = document.createElement('p')
  where.className = 'text-xs text-ink-muted'
  where.textContent = p.manualLocation
    ? 'Position picked by hand on the map (not a GPS fix).'
    : `GPS fix, ${accuracyLabel(p.accuracyM === undefined ? null : p.accuracyM)}.`

  root.append(title, status, note, contact, where)

  const actions = helpActionsFor(p.status)
  if (actions.length > 0) {
    const row = document.createElement('div')
    row.className = 'flex flex-wrap gap-2 pt-2'
    for (const a of actions) {
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = a.label
      // The next step is the primary; the rest are outlined.
      button.className = buttonClass(a === actions[0] && a.status !== 'cancelled' ? 'primary' : 'secondary', 'sm')
      button.addEventListener('click', () => onAction(a.status))
      row.append(button)
    }
    root.append(row)
  }
  return root
}

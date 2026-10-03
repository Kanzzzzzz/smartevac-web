import type { Feature, FeatureCollection, LineString, Point } from 'geojson'
import { incidentLabel, type IncidentMarker } from './incidents'
import type { Clock } from './timeFormat'
import type { MapEvacuationCenter, MapRoadSegment } from './types'

// Pure conversions from Supabase rows to GeoJSON. No network, no env.
//
// COORDINATE ORDER: GeoJSON and MapLibre use [longitude, latitude]. The
// database, node ids ("<lat>_<lng>") and the mobile app all use lat, lng.
// Every position in this file is built through toPosition() so the swap
// happens in exactly one place.
//
// map_road_segments and map_evacuation_centers already embed coordinates
// (and map_road_segments the dedup and each segment's status), so no
// separate node lookup is needed here.

/** Kept minimal: the map looks the full segment up by segment_id on click. */
export interface RoadProps {
  segment_id: string
  status: string
}

export interface CenterProps {
  center_id: number
  center_name: string
  status: string
  current_occupancy: number
  max_capacity: number
  /** Inside the Poblacion scope box; the map hides the others by default. */
  in_scope: boolean
  /** A designated shelter; the Overview map draws only these. */
  is_shelter: boolean
}

function toPosition(lat: number | null, lng: number | null): [number, number] | null {
  return lat === null || lng === null ? null : [lng, lat]
}

/**
 * One LineString per segment, plus a midpoint marker for every segment that
 * is not open so its status can be drawn as an icon, not only as a line
 * color. Postgres reports every view column as nullable even though the
 * coordinates come from an inner join to nodes (NOT NULL lat/lng); a row can
 * only land in `unplaced` if that guarantee is broken by a schema change.
 */
export function roadSegmentsToGeoJSON(rows: MapRoadSegment[]) {
  const lines: Feature<LineString, RoadProps>[] = []
  const markers: Feature<Point, RoadProps>[] = []
  const unplaced: MapRoadSegment[] = []
  for (const row of rows) {
    const from = toPosition(row.source_lat, row.source_lng)
    const to = toPosition(row.target_lat, row.target_lng)
    if (!from || !to || row.segment_id === null) {
      unplaced.push(row)
      continue
    }
    const properties: RoadProps = { segment_id: row.segment_id, status: row.status ?? 'open' }
    lines.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: [from, to] }, properties })
    if (properties.status !== 'open') {
      const mid: [number, number] = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]
      markers.push({ type: 'Feature', geometry: { type: 'Point', coordinates: mid }, properties })
    }
  }
  const collection: FeatureCollection<LineString, RoadProps> = {
    type: 'FeatureCollection',
    features: lines,
  }
  const markerCollection: FeatureCollection<Point, RoadProps> = {
    type: 'FeatureCollection',
    features: markers,
  }
  return { collection, markers: markerCollection, unplaced }
}

/** See roadSegmentsToGeoJSON: unplaced should stay empty barring a schema regression. */
export function evacuationCentersToGeoJSON(rows: MapEvacuationCenter[]) {
  const features: Feature<Point, CenterProps>[] = []
  const unplaced: MapEvacuationCenter[] = []
  for (const row of rows) {
    const position = toPosition(row.latitude, row.longitude)
    if (
      !position ||
      row.center_id === null ||
      row.center_name === null ||
      row.current_status === null ||
      row.current_occupancy === null ||
      row.max_capacity === null
    ) {
      unplaced.push(row)
      continue
    }
    features.push({
      type: 'Feature',
      id: row.center_id,
      geometry: { type: 'Point', coordinates: position },
      properties: {
        center_id: row.center_id,
        center_name: row.center_name,
        status: row.current_status,
        current_occupancy: row.current_occupancy,
        max_capacity: row.max_capacity,
        in_scope: row.in_scope ?? false,
        is_shelter: row.is_shelter ?? true,
      },
    })
  }
  const collection: FeatureCollection<Point, CenterProps> = { type: 'FeatureCollection', features }
  return { collection, unplaced }
}

export interface IncidentProps {
  marker_id: number
  /** "Fire reported at 3:42 PM": drawn next to the flame marker. */
  label: string
  note: string | null
  created_by_name: string | null
}

/** Active incident markers as points. */
export function incidentsToGeoJSON(markers: IncidentMarker[], clock: Clock): FeatureCollection<Point, IncidentProps> {
  return {
    type: 'FeatureCollection',
    features: markers.map((m) => ({
      type: 'Feature',
      id: m.marker_id,
      geometry: { type: 'Point', coordinates: [m.longitude, m.latitude] },
      properties: { marker_id: m.marker_id, label: incidentLabel(m, clock), note: m.note, created_by_name: m.createdByName },
    })),
  }
}

import type { FeatureCollection, LineString, Point } from 'geojson'
import { supabase } from './supabaseClient'
import {
  evacuationCentersToGeoJSON,
  incidentsToGeoJSON,
  roadSegmentsToGeoJSON,
  type CenterProps,
  type IncidentProps,
  type RoadProps,
} from './geojson'
import { loadActiveIncidents, type IncidentMarker } from './incidents'
import { fetchAllPages } from './pagination'
import { toSegmentRows, type SegmentRow } from './segments'
import { preferenceStore } from './usePreference'
import type { MapEvacuationCenter, MapRoadSegment } from './types'

export interface MapData {
  roads: FeatureCollection<LineString, RoadProps>
  /** Midpoint of every segment that is not open, for its status icon. */
  roadMarkers: FeatureCollection<Point, RoadProps>
  centers: FeatureCollection<Point, CenterProps>
  /** Active fire markers (display only). */
  incidents: FeatureCollection<Point, IncidentProps>
  incidentList: IncidentMarker[]
  /** Every drawn segment by segment_id: what a click on the map selects. */
  segments: Map<string, SegmentRow>
  stats: {
    roadSegments: number
    centers: number
  }
  /** Rows a schema regression left without usable coordinates (see geojson.ts). */
  unplacedRoadSegments: MapRoadSegment[]
  unplacedCenters: MapEvacuationCenter[]
  loadedAt: Date
}

/**
 * In-scope segments, named and unnamed alike (986 today: 208 named, 778
 * unnamed). That is 14 rows under the 1,000-row cap, so this pages anyway
 * rather than start silently dropping roads the day the scope grows.
 */
function fetchInScopeRoadSegments() {
  return fetchAllPages<MapRoadSegment>('road segments', (from, to) =>
    supabase
      .from('map_road_segments')
      .select('*')
      .eq('in_scope', true)
      .order('edge_id')
      .range(from, to),
  )
}

/** Every center, in scope or not: commanders need to see all of them. */
async function fetchCenters() {
  const { data, error } = await supabase
    .from('map_evacuation_centers')
    .select('*')
    .order('center_name')
  if (error) throw new Error(`Could not load evacuation centers: ${error.message}`)
  return data
}

export async function loadMapData(): Promise<MapData> {
  const [edges, centers, incidentList] = await Promise.all([fetchInScopeRoadSegments(), fetchCenters(), loadActiveIncidents()])

  const roads = roadSegmentsToGeoJSON(edges)
  const centerPoints = evacuationCentersToGeoJSON(centers)
  const segmentRows = await toSegmentRows(edges)

  return {
    roads: roads.collection,
    roadMarkers: roads.markers,
    centers: centerPoints.collection,
    // The Overview redraws these labels when the clock preference changes.
    incidents: incidentsToGeoJSON(incidentList, preferenceStore.get('clock')),
    incidentList,
    segments: new Map(segmentRows.map((s) => [s.segment_id, s])),
    stats: {
      roadSegments: roads.collection.features.length,
      centers: centerPoints.collection.features.length,
    },
    unplacedRoadSegments: roads.unplaced,
    unplacedCenters: centerPoints.unplaced,
    loadedAt: new Date(),
  }
}

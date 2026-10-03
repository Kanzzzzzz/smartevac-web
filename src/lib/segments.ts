import { adminIdsOf, fetchAdminNames } from './admins'
import { fetchAllPages } from './pagination'
import type { RoadStatus } from './roadStatus'
import { supabase } from './supabaseClient'
import type { MapRoadSegment } from './types'

// Road segments, the unit a status applies to. The Roads list and the
// Overview map both read SegmentRow, and both change status only through
// setSegmentStatus, so the two views cannot disagree about what a segment
// is or how it is changed.

export interface SegmentRow {
  /** "<source_node_id>|<target_node_id>": the key set_segment_status takes. */
  segment_id: string
  edge_id: number
  /** The OSM way this segment belongs to. Several segments share one way. */
  way_id: string | null
  /** Null for unnamed roads; show segmentName() instead of this directly. */
  road_name: string | null
  status: string
  reason: string | null
  /** Null when the segment is open: segment_status keeps no row for open segments. */
  updated_at: string | null
  updatedByName: string | null
  inScope: boolean
  lengthMeters: number | null
}

export const UNNAMED_ROAD = 'Unnamed road'

export function segmentName(segment: Pick<SegmentRow, 'road_name'>): string {
  return segment.road_name ?? UNNAMED_ROAD
}

export function segmentLengthText(segment: Pick<SegmentRow, 'lengthMeters'>): string | null {
  return segment.lengthMeters === null ? null : `${Math.round(segment.lengthMeters)} m segment`
}

/**
 * Names one segment where there is no "Segment N of M" to lean on (the map
 * only loads in-scope segments, so it cannot number along a whole way):
 * "Locsin Street (OSM way/123, 42 m segment)" or "Unnamed road (…)".
 */
export function describeSegment(segment: SegmentRow): string {
  const details = [segment.way_id ? `OSM ${segment.way_id}` : null, segmentLengthText(segment)]
    .filter(Boolean)
    .join(', ')
  return details ? `${segmentName(segment)} (${details})` : segmentName(segment)
}

/**
 * segment_id, edge_id and status can only be null if the view breaks (edges
 * has NOT NULL node ids, status is COALESCEd to 'open'). A row missing one
 * throws, and the page shows the error, rather than quietly dropping a road
 * segment a commander needs to see.
 */
export async function toSegmentRows(rows: MapRoadSegment[]): Promise<SegmentRow[]> {
  const adminNames = await fetchAdminNames(adminIdsOf(rows))
  return rows.map((row) => {
    if (row.segment_id === null || row.edge_id === null || row.status === null) {
      throw new Error(`map_road_segments returned an incomplete row: ${JSON.stringify(row)}`)
    }
    return {
      segment_id: row.segment_id,
      edge_id: row.edge_id,
      way_id: row.way_id,
      road_name: row.road_name,
      status: row.status,
      reason: row.reason,
      updated_at: row.updated_at,
      updatedByName: row.updated_by ? (adminNames.get(row.updated_by) ?? null) : null,
      inScope: row.in_scope ?? false,
      lengthMeters: row.base_weight,
    }
  })
}

/**
 * Every segment of a named road, in scope or not (2,462 rows today, so this
 * pages past the 1,000-row cap). Loading whole ways, not just their in-scope
 * segments, is what keeps "Segment N of M" numbering stable when the
 * out-of-scope toggle changes what is shown.
 */
export async function loadNamedSegments(): Promise<SegmentRow[]> {
  const rows = await fetchAllPages<MapRoadSegment>('road segments', (from, to) =>
    supabase
      .from('map_road_segments')
      .select('*')
      .not('road_name', 'is', null)
      .order('edge_id')
      .range(from, to),
  )
  return toSegmentRows(rows)
}

export interface NumberedSegment extends SegmentRow {
  /** 1-based position along the way. */
  index: number
  /** Segments in the whole way, including any outside the current filter. */
  count: number
}

export interface WayGroup {
  way_id: string
  road_name: string | null
  segments: NumberedSegment[]
}

/**
 * Groups segments by way and numbers them along it. Edge ids were assigned
 * walking each way's line from one end to the other (every consecutive pair
 * shares a node), so ordering by edge_id is ordering along the road.
 */
export function groupByWay(segments: SegmentRow[]): WayGroup[] {
  const byWay = new Map<string, SegmentRow[]>()
  for (const segment of segments) {
    const key = segment.way_id ?? `segment:${segment.segment_id}`
    const list = byWay.get(key)
    if (list) list.push(segment)
    else byWay.set(key, [segment])
  }
  const groups: WayGroup[] = []
  for (const [way_id, list] of byWay) {
    list.sort((a, b) => a.edge_id - b.edge_id)
    groups.push({
      way_id,
      road_name: list[0].road_name,
      segments: list.map((segment, i) => ({ ...segment, index: i + 1, count: list.length })),
    })
  }
  return groups.sort(
    (a, b) =>
      segmentName(a).localeCompare(segmentName(b)) || a.way_id.localeCompare(b.way_id),
  )
}

export interface SetSegmentStatusResult {
  segment_id: string
  status: string
  ledger_version: number
}

/**
 * The one call that changes a segment's status. set_segment_status updates
 * (or, for 'open', deletes) the segment_status row, bumps
 * ledger_meta.current_version and writes the admin_updates audit row, all
 * atomically inside the function. Nothing here replicates any of that.
 */
export async function setSegmentStatus(
  segmentId: string,
  status: RoadStatus,
): Promise<SetSegmentStatusResult> {
  const { data, error } = await supabase.rpc('set_segment_status', {
    p_segment_id: segmentId,
    p_status: status,
  })
  if (error) throw new Error(error.message)
  const result = data?.[0]
  if (!result) throw new Error('set_segment_status did not return a result')
  return result
}

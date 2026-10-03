import type { Tables } from './database.types'

// Row shapes for the tables and view this app reads. They mirror the live
// Postgres schema column for column (including nullability); the checks at
// the bottom fail to compile if they drift from database.types.ts, which is
// generated from the database with `npm run gen:types`.

/** public.nodes: road-graph vertices and shelter points. node_id is "<lat>_<lng>". */
export interface Node {
  node_id: string
  latitude: number
  longitude: number
  is_shelter: boolean
  in_scope: boolean | null
}

/** public.evacuation_centers. current_status is constrained to 'open' | 'full' | 'closed'. */
export interface EvacuationCenter {
  center_id: number
  center_name: string
  node_id: string
  max_capacity: number
  current_occupancy: number
  current_status: string
  updated_at: string
  /** Admin who last changed the center (set by set_center_status / adjust_center_occupancy). */
  updated_by: string | null
  /** A designated evacuation shelter (set_center_shelter). Occupancy is only tracked for these. */
  is_shelter: boolean
}

/** public.admin_profiles. admin_id is the auth.users id (auth.uid()). */
export interface AdminProfile {
  admin_id: string
  admin_name: string
  role: string
  created_at: string
}

/**
 * public.map_road_segments: one row per physical road segment (edges
 * filtered to `source_node_id < target_node_id`), with both endpoints'
 * lat/lng joined in from nodes and its current status LEFT JOINed from
 * segment_status.
 *
 * - segment_id is "<source_node_id>|<target_node_id>" in that canonical
 *   order; it is the key set_segment_status takes (the function normalizes
 *   a reversed id to this order itself).
 * - status is COALESCEd to 'open': segment_status only holds rows for
 *   segments that are not open, and set_segment_status deletes the row when
 *   a segment is reopened. So reason, updated_by and updated_at are null for
 *   every open segment, including one an admin has just reopened.
 * - way_id is set on every current row; road_name is null for unnamed roads.
 *
 * Every column is nullable because Postgres reports view columns that way.
 */
export interface MapRoadSegment {
  edge_id: number | null
  source_node_id: string | null
  target_node_id: string | null
  segment_id: string | null
  road_name: string | null
  way_id: string | null
  base_weight: number | null
  source_lat: number | null
  source_lng: number | null
  target_lat: number | null
  target_lng: number | null
  in_scope: boolean | null
  status: string | null
  reason: string | null
  updated_by: string | null
  updated_at: string | null
}

/**
 * public.map_evacuation_centers: evacuation_centers joined to its node's
 * lat/lng, unfiltered by scope (same rows as evacuation_centers).
 */
export interface MapEvacuationCenter {
  center_id: number | null
  center_name: string | null
  max_capacity: number | null
  current_occupancy: number | null
  current_status: string | null
  latitude: number | null
  longitude: number | null
  in_scope: boolean | null
  updated_at: string | null
  updated_by: string | null
  is_shelter: boolean | null
}

/**
 * public.log_entries: the audit log (admin_updates) LEFT JOINed to
 * admin_profiles for admin_name. security_invoker, so the tables' RLS applies:
 * signed-in users read it, anon is refused. Nullable columns as Postgres
 * reports every view column; admin_name is genuinely null when admin_id has
 * no profile (or is null).
 */
export interface LogEntryRow {
  update_id: number | null
  admin_id: string | null
  admin_name: string | null
  target_type: string | null
  target_id: string | null
  update_action: string | null
  old_value: string | null
  new_value: string | null
  source: string | null
  ledger_version: number | null
  timestamp: string | null
}

/**
 * public.disaster_state: one row (id is always true), the municipality-wide
 * active disaster. Readable by everyone, anonymous included; changed only
 * through set_active_disaster (commanders). activated_by/activated_at are null
 * until it is first set.
 */
export interface DisasterStateRow {
  id: boolean
  hazard_type: string
  level: string
  message: string | null
  activated_by: string | null
  activated_at: string | null
}

/**
 * public.incident_markers: a reported hazard at a point (for now only fire).
 * Readable by everyone; changed only through place_incident_marker and
 * clear_incident_marker (any admin). Cleared markers stay, with who and when.
 */
export interface IncidentMarkerRow {
  marker_id: number
  hazard_type: string
  latitude: number
  longitude: number
  note: string | null
  active: boolean
  created_by: string
  created_at: string
  cleared_by: string | null
  cleared_at: string | null
}

type Equals<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
type Assert<T extends true> = T

export type SchemaChecks = [
  Assert<Equals<Node, Tables<'nodes'>>>,
  Assert<Equals<EvacuationCenter, Tables<'evacuation_centers'>>>,
  Assert<Equals<AdminProfile, Tables<'admin_profiles'>>>,
  Assert<Equals<MapRoadSegment, Tables<'map_road_segments'>>>,
  Assert<Equals<MapEvacuationCenter, Tables<'map_evacuation_centers'>>>,
  Assert<Equals<LogEntryRow, Tables<'log_entries'>>>,
  Assert<Equals<DisasterStateRow, Tables<'disaster_state'>>>,
  Assert<Equals<IncidentMarkerRow, Tables<'incident_markers'>>>,
]

import { adminIdsOf, fetchAdminNames } from './admins'
import { supabase } from './supabaseClient'
import { formatExact, type Clock } from './timeFormat'

// Incident markers: points where an admin reported a fire. Display only;
// nothing here affects routing. Independent of the active disaster.

export const INCIDENT_NOTE_MAX = 500

export interface IncidentMarker {
  marker_id: number
  hazard: string
  latitude: number
  longitude: number
  note: string | null
  createdAt: string
  /** The admin who placed it, so a dashboard can tell its own markers from others'. */
  createdBy: string
  createdByName: string | null
}

/** "Fire reported at 3:42 PM", with the date when it was not today, in the chosen clock. */
export function incidentLabel(marker: Pick<IncidentMarker, 'hazard' | 'createdAt'>, clock: Clock, now = new Date()): string {
  const what = marker.hazard === 'fire' ? 'Fire' : marker.hazard
  return `${what} reported at ${formatExact(marker.createdAt, clock, now)}`
}

/** Active markers, newest first. Admin names resolve only for signed-in admins (RLS). */
export async function loadActiveIncidents(): Promise<IncidentMarker[]> {
  const { data, error } = await supabase
    .from('incident_markers')
    .select('marker_id, hazard_type, latitude, longitude, note, created_at, created_by')
    .eq('active', true)
    .order('created_at', { ascending: false })
  if (error) throw new Error(`Could not load fire markers: ${error.message}`)
  const names = await fetchAdminNames(adminIdsOf(data.map((m) => ({ updated_by: m.created_by }))))
  return data.map((m) => ({
    marker_id: m.marker_id,
    hazard: m.hazard_type,
    latitude: m.latitude,
    longitude: m.longitude,
    note: m.note,
    createdAt: m.created_at,
    createdBy: m.created_by,
    createdByName: names.get(m.created_by) ?? null,
  }))
}

/**
 * How many markers are active, for the top bar on every page. A head-only
 * count: no rows are transferred.
 */
export async function countActiveIncidents(): Promise<number> {
  const { count, error } = await supabase
    .from('incident_markers')
    .select('marker_id', { count: 'exact', head: true })
    .eq('active', true)
  if (error) throw new Error(`Could not count fire markers: ${error.message}`)
  return count ?? 0
}

/** Any admin. place_incident_marker writes the audit row and bumps the ledger. */
export async function placeIncidentMarker(latitude: number, longitude: number, note: string | null) {
  const { data, error } = await supabase.rpc('place_incident_marker', {
    p_latitude: latitude,
    p_longitude: longitude,
    ...(note ? { p_note: note } : {}),
  })
  if (error) throw new Error(error.message)
  const result = data?.[0]
  if (!result) throw new Error('place_incident_marker did not return a result')
  return result
}

/** Any admin. Clearing one that is already cleared changes nothing (changed = false). */
export async function clearIncidentMarker(markerId: number) {
  const { data, error } = await supabase.rpc('clear_incident_marker', { p_marker_id: markerId })
  if (error) throw new Error(error.message)
  const result = data?.[0]
  if (!result) throw new Error('clear_incident_marker did not return a result')
  return result
}

import { adminIdsOf, fetchAdminNames } from './admins'
import type { CenterStatus } from './centerStatus'
import { supabase } from './supabaseClient'

// Evacuation centers for the Centers tab. Status and occupancy change only
// through set_center_status and adjust_center_occupancy, which apply the
// capacity rules, bump the ledger and write the audit rows atomically.

export interface CenterRow {
  center_id: number
  center_name: string
  max_capacity: number
  current_occupancy: number
  status: string
  /** Inside the Poblacion scope box (the defended MVP area). */
  inScope: boolean
  updated_at: string | null
  /** Null until an admin has changed the center through the web RPCs. */
  updatedByName: string | null
  /** A designated evacuation shelter: occupancy is tracked only for these. */
  isShelter: boolean
}

/** Every center, in scope or not (14 today). */
export async function loadCenters(): Promise<CenterRow[]> {
  const { data, error } = await supabase
    .from('map_evacuation_centers')
    .select('*')
    .order('center_name')
  if (error) throw new Error(`Could not load evacuation centers: ${error.message}`)
  const adminNames = await fetchAdminNames(adminIdsOf(data))
  return data.map((row) => {
    // NOT NULL on evacuation_centers; the view only reports them nullable.
    if (
      row.center_id === null ||
      row.center_name === null ||
      row.max_capacity === null ||
      row.current_occupancy === null ||
      row.current_status === null ||
      row.is_shelter === null
    ) {
      throw new Error(`map_evacuation_centers returned an incomplete row: ${JSON.stringify(row)}`)
    }
    return {
      center_id: row.center_id,
      center_name: row.center_name,
      max_capacity: row.max_capacity,
      current_occupancy: row.current_occupancy,
      status: row.current_status,
      inScope: row.in_scope ?? false,
      updated_at: row.updated_at,
      updatedByName: row.updated_by ? (adminNames.get(row.updated_by) ?? null) : null,
      isShelter: row.is_shelter,
    }
  })
}

export interface SetCenterStatusResult {
  center_id: number
  /** What was applied: 'open' on a center at capacity comes back 'full'. */
  status: string
  current_occupancy: number
  max_capacity: number
  /** False when nothing changed (no audit row was written). */
  changed: boolean
  ledger_version: number
}

export async function setCenterStatus(centerId: number, status: CenterStatus): Promise<SetCenterStatusResult> {
  const { data, error } = await supabase.rpc('set_center_status', { p_center_id: centerId, p_status: status })
  if (error) throw new Error(error.message)
  const result = data?.[0]
  if (!result) throw new Error('set_center_status did not return a result')
  return result
}

export interface AdjustOccupancyResult {
  center_id: number
  current_occupancy: number
  /** What was actually applied after clamping to 0..max_capacity. */
  applied_delta: number
  max_capacity: number
  status: string
  /** True when the change flipped the status automatically (open <-> full). */
  auto_status_changed: boolean
  ledger_version: number
}

/** `delta` is people arriving (+) or leaving (-); the server clamps to 0..capacity. */
export async function adjustCenterOccupancy(centerId: number, delta: number): Promise<AdjustOccupancyResult> {
  const { data, error } = await supabase.rpc('adjust_center_occupancy', { p_center_id: centerId, p_delta: delta })
  if (error) throw new Error(error.message)
  const result = data?.[0]
  if (!result) throw new Error('adjust_center_occupancy did not return a result')
  return result
}

export interface SetCenterShelterResult {
  center_id: number
  is_shelter: boolean
  /** False when the center already had this value (no audit row was written). */
  changed: boolean
  ledger_version: number
}

/** Commanders only; set_center_shelter writes the audit row and bumps the ledger. */
export async function setCenterShelter(centerId: number, isShelter: boolean): Promise<SetCenterShelterResult> {
  const { data, error } = await supabase.rpc('set_center_shelter', { p_center_id: centerId, p_is_shelter: isShelter })
  if (error) throw new Error(error.message)
  const result = data?.[0]
  if (!result) throw new Error('set_center_shelter did not return a result')
  return result
}

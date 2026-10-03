import { supabase } from './supabaseClient'

/**
 * Admin display names by admin_id, for "last updated by" columns.
 * admin_profiles RLS lets any authenticated admin read every row, so this is
 * one request.
 */
export async function fetchAdminNames(adminIds: string[]): Promise<Map<string, string>> {
  if (adminIds.length === 0) return new Map()
  const { data, error } = await supabase
    .from('admin_profiles')
    .select('admin_id, admin_name')
    .in('admin_id', adminIds)
  if (error) throw new Error(`Could not load admin names: ${error.message}`)
  return new Map(data.map((admin) => [admin.admin_id, admin.admin_name]))
}

/** Distinct non-null updated_by ids from a set of rows. */
export function adminIdsOf(rows: { updated_by: string | null }[]): string[] {
  return [...new Set(rows.map((r) => r.updated_by).filter((id): id is string => id !== null))]
}

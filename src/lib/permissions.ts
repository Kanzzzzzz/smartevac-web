// Who may do what, as the database enforces it today. Read from the current
// function bodies and policies in smartevac-mobile/supabase/migrations;
// tests/permissions.test.ts re-reads those files and fails if this table and
// the SQL disagree. Pure and import-free. Read-only: nothing here grants or
// checks anything, the database does.

/** The values admin_profiles.role allows (admin_profiles_role_check, baseline migration). */
export const ROLES = ['commander', 'operator', 'center_manager', 'field_responder'] as const
export type Role = (typeof ROLES)[number]

export const ROLE_LABELS: Record<Role, string> = {
  commander: 'Commander',
  operator: 'Operator',
  center_manager: 'Center manager',
  field_responder: 'Field responder',
}

/** "admin": any admin_profiles row; "commander": the role must be commander. */
export type Who = 'admin' | 'commander'

export interface PermissionRow {
  action: string
  /** The function (or policy) that enforces it. */
  enforcedBy: string
  kind: 'function' | 'policy'
  /** The migration that holds the current definition. */
  migration: string
  who: Who
  /** The intended policy, for the comparison under the table. */
  intended: Who
}

export const PERMISSIONS: PermissionRow[] = [
  { action: 'Set the active disaster (alert state)', enforcedBy: 'set_active_disaster', kind: 'function', migration: '20261001104225_active_disaster_state.sql', who: 'commander', intended: 'commander' },
  { action: 'Designate or undesignate shelters', enforcedBy: 'set_center_shelter', kind: 'function', migration: '20261001234500_center_shelter_flag.sql', who: 'commander', intended: 'commander' },
  { action: 'Send a push notification to phones', enforcedBy: 'request_push', kind: 'function', migration: '20261002130000_request_push.sql', who: 'commander', intended: 'commander' },
  { action: 'Block or reopen road segments', enforcedBy: 'set_segment_status', kind: 'function', migration: '20260925152616_set_segment_status_admin_check.sql', who: 'admin', intended: 'commander' },
  { action: 'Change a center’s status', enforcedBy: 'set_center_status', kind: 'function', migration: '20260925142539_center_status_and_occupancy_rpcs.sql', who: 'admin', intended: 'admin' },
  { action: 'Change a shelter’s occupancy', enforcedBy: 'adjust_center_occupancy', kind: 'function', migration: '20260925142539_center_status_and_occupancy_rpcs.sql', who: 'admin', intended: 'admin' },
  { action: 'Place a fire marker', enforcedBy: 'place_incident_marker', kind: 'function', migration: '20261001144448_incident_markers.sql', who: 'admin', intended: 'admin' },
  { action: 'Clear a fire marker', enforcedBy: 'clear_incident_marker', kind: 'function', migration: '20261001144448_incident_markers.sql', who: 'admin', intended: 'admin' },
  { action: 'Change a help request’s status', enforcedBy: 'set_help_request_status', kind: 'function', migration: '20261002100000_help_requests.sql', who: 'admin', intended: 'admin' },
  { action: 'Read help requests', enforcedBy: 'admins read help_requests', kind: 'policy', migration: '20261002100000_help_requests.sql', who: 'admin', intended: 'admin' },
  { action: 'Read the audit log', enforcedBy: 'admins read audit log', kind: 'policy', migration: '20261001094919_restrict_audit_and_profile_reads_to_admins.sql', who: 'admin', intended: 'admin' },
]

/** Whether a role may perform a row's action. A user with no admin role may do none of them. */
export function allows(row: PermissionRow, role: string | null): boolean {
  if (role === null || !(ROLES as readonly string[]).includes(role)) return false
  return row.who === 'admin' || role === 'commander'
}

/** Rows where today's check differs from the intended policy. */
export function policyDifferences(rows: PermissionRow[] = PERMISSIONS): PermissionRow[] {
  return rows.filter((r) => r.who !== r.intended)
}

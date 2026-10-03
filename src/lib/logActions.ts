// Readable names for the audit log's update_action codes: the fixed set the
// RPCs write (set_segment_status, set_center_status, adjust_center_occupancy,
// set_active_disaster, set_center_shelter, place_incident_marker,
// clear_incident_marker, set_help_request_status, request_push)
// plus two retired codes kept readable for old rows: ROAD_STATUS_CHANGED (the
// whole-road system) and CENTER_SUITABILITY_CHANGED (set_place_suitability,
// replaced by set_center_shelter in migration 20261001234500). Anything not
// listed is shown as its raw code, not guessed at.

/** 'disaster' values are "hazard/level", e.g. "typhoon/warning". */
/** 'shelter' values are "shelter" / "not_shelter". */
/** 'suitability' (old rows only) values list the hazards served: "typhoon+earthquake", "typhoon", "earthquake", "none". */
/** 'help-status' values are help request statuses: new, acknowledged, responding, resolved, cancelled. */
/** 'push-title': new_value is the notification's title; old_value is always null. */
export type LogValueKind = 'road-status' | 'center-status' | 'count' | 'disaster' | 'shelter' | 'suitability' | 'help-status' | 'push-title'

interface ActionInfo {
  label: string
  /** How old_value / new_value should be read. Omitted: shown as plain text. */
  values?: LogValueKind
}

const ACTIONS: Record<string, ActionInfo> = {
  SEGMENT_STATUS_CHANGED: { label: 'Road status changed', values: 'road-status' },
  ROAD_STATUS_CHANGED: { label: 'Whole-road status changed (old system)', values: 'road-status' },
  CENTER_STATUS_CHANGED: { label: 'Center status changed', values: 'center-status' },
  CENTER_AUTO_STATUS: { label: 'Center status changed automatically', values: 'center-status' },
  CENTER_OCCUPANCY_CHANGED: { label: 'Occupancy changed', values: 'count' },
  CENTER_SHELTER_CHANGED: { label: 'Shelter designation changed', values: 'shelter' },
  CENTER_SUITABILITY_CHANGED: { label: 'What the place serves changed (old system)', values: 'suitability' },
  DISASTER_STATE_CHANGED: { label: 'Active disaster changed', values: 'disaster' },
  DISASTER_MESSAGE_CHANGED: { label: 'Active disaster message changed', values: 'disaster' },
  /** Placed: new value "fire at <lat>, <lng>". Cleared: "active" -> "cleared". */
  INCIDENT_MARKER_PLACED: { label: 'Fire marker placed' },
  INCIDENT_MARKER_CLEARED: { label: 'Fire marker cleared' },
  /** set_help_request_status. Submissions, merges and resident cancellations are not admin actions and write no audit row. */
  HELP_REQUEST_STATUS_CHANGED: { label: 'Help request status changed', values: 'help-status' },
  /** Written when request_push allows a send, before the push service is called. */
  PUSH_REQUESTED: { label: 'Phone notification requested', values: 'push-title' },
}

export function logAction(code: string): ActionInfo | null {
  return ACTIONS[code] ?? null
}

export const TARGET_LABELS: Record<string, string> = {
  road: 'Road',
  center: 'Center',
  account: 'Account',
  disaster: 'Disaster',
  incident: 'Incident',
  help_request: 'Help request',
}

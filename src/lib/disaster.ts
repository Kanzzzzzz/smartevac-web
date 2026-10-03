import { fetchAdminNames } from './admins'
import type { StatusStyle } from './statusIcon'
import { STATUS_COLORS } from '../theme/tokens'
import { supabase } from './supabaseClient'

// The municipality-wide "active disaster" a commander sets on the Alerts tab.
// The values mirror the disaster_state check constraints; set_active_disaster
// is the only way to change it (commanders only, audited, bumps the ledger).

export const HAZARDS = ['none', 'typhoon', 'earthquake', 'fire'] as const
export type Hazard = (typeof HAZARDS)[number]

export const LEVELS = ['normal', 'advisory', 'warning', 'evacuate'] as const
export type Level = (typeof LEVELS)[number]

export const HAZARD_LABELS: Record<Hazard, string> = {
  none: 'None',
  typhoon: 'Typhoon',
  earthquake: 'Earthquake',
  fire: 'Fire',
}

/** 24x24 outline icons, drawn next to the hazard's name (never on their own). */
export const HAZARD_ICON_PATHS: Record<Hazard, string> = {
  none: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12.5l2.7 2.7L16 9.8',
  typhoon: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 3c-4 0-7 2-8 5M12 21c4 0 7-2 8-5M3 12c0 4 2 7 5 8M21 12c0-4-2-7-5-8',
  earthquake: 'M2 12h4l2-5 3 10 3-12 3 9 2-2h3',
  fire: 'M12 21c-4 0-6.5-2.6-6.5-6.2 0-3.6 2.7-5.6 4.1-9.3.9 2.4 2.4 3.4 3.4 2.2.4 2.2 3.5 3.4 3.5 7.1 0 3.6-2.5 6.2-4.5 6.2zM12 21c-1.7 0-2.8-1.2-2.8-2.8 0-1.8 1.6-2.7 2.3-4.4.8 1.5 3.3 2.4 3.3 4.4 0 1.6-1.1 2.8-2.8 2.8z',
}

/** Levels, from the shared shape/glyph vocabulary: never color alone. */
export const LEVEL_STYLES: Record<Level, StatusStyle> = {
  normal: { label: 'Normal', color: STATUS_COLORS.open, shape: 'circle', glyph: 'check' },
  advisory: { label: 'Advisory', color: STATUS_COLORS.flooded, shape: 'diamond', glyph: 'info' },
  warning: { label: 'Warning', color: STATUS_COLORS.full, shape: 'triangle', glyph: 'exclaim' },
  evacuate: { label: 'Evacuate', color: STATUS_COLORS.blocked, shape: 'square', glyph: 'exclaim' },
}

/** What each level asks of residents; shown under the level picker. */
export const LEVEL_MEANING: Record<Level, string> = {
  normal: 'Nothing unusual.',
  advisory: 'Something is developing. Stay informed.',
  warning: 'A hazard is expected. Get ready to leave.',
  evacuate: 'Leave now and go to an evacuation center.',
}

export const MESSAGE_MAX = 500

export function isHazard(v: string): v is Hazard {
  return (HAZARDS as readonly string[]).includes(v)
}
export function isLevel(v: string): v is Level {
  return (LEVELS as readonly string[]).includes(v)
}
export function hazardLabel(v: string): string {
  return isHazard(v) ? HAZARD_LABELS[v] : v
}
export function levelStyle(v: string): StatusStyle {
  return isLevel(v) ? LEVEL_STYLES[v] : { label: v, color: STATUS_COLORS.closed, shape: 'circle', glyph: 'question' }
}

export interface DisasterState {
  hazard: string
  level: string
  message: string | null
  activatedAt: string | null
  /** Null until a commander first sets it. */
  activatedBy: string | null
  /** Null if never set, or if the admin's profile is not readable. */
  activatedByName: string | null
}

export async function loadDisasterState(): Promise<DisasterState> {
  const { data, error } = await supabase
    .from('disaster_state')
    .select('hazard_type, level, message, activated_by, activated_at')
    .single()
  if (error) throw new Error(`Could not load the active disaster: ${error.message}`)
  const names = await fetchAdminNames(data.activated_by ? [data.activated_by] : [])
  return {
    hazard: data.hazard_type,
    level: data.level,
    message: data.message,
    activatedAt: data.activated_at,
    activatedBy: data.activated_by,
    activatedByName: data.activated_by ? (names.get(data.activated_by) ?? null) : null,
  }
}

export interface SetActiveDisasterResult {
  hazard_type: string
  level: string
  message: string | null
  /** False when this was already the state (no audit row was written). */
  changed: boolean
  ledger_version: number
}

/**
 * set_active_disaster checks the caller is a commander, validates the
 * combination, updates the row, bumps the ledger and writes the audit row,
 * all in one transaction.
 */
export async function setActiveDisaster(hazard: Hazard, level: Level, message: string | null): Promise<SetActiveDisasterResult> {
  const { data, error } = await supabase.rpc('set_active_disaster', {
    p_hazard: hazard,
    p_level: level,
    ...(message ? { p_message: message } : {}),
  })
  if (error) throw new Error(error.message)
  const result = data?.[0]
  if (!result) throw new Error('set_active_disaster did not return a result')
  return result
}

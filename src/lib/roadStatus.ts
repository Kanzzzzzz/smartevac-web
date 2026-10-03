// Road status: the values allowed by the road_status_status_check
// constraint, plus how each is shown. Status is never carried by color
// alone: every status also has a label and a distinct icon shape (see
// statusIcon.ts for the shared shape/glyph vocabulary). Colors match the
// mobile app's StatusColors (light theme) so a road reads the same on both.
import type { StatusStyle } from './statusIcon'
import { STATUS_COLORS } from '../theme/tokens'

export const ROAD_STATUSES = ['open', 'blocked', 'flooded', 'damaged'] as const
export type RoadStatus = (typeof ROAD_STATUSES)[number]

export function isRoadStatus(value: string): value is RoadStatus {
  return (ROAD_STATUSES as readonly string[]).includes(value)
}

export const ROAD_STATUS_STYLES: Record<RoadStatus, StatusStyle> = {
  open: { label: 'Open', color: STATUS_COLORS.open, shape: 'circle', glyph: 'check' },
  blocked: { label: 'Blocked', color: STATUS_COLORS.blocked, shape: 'square', glyph: 'cross' },
  flooded: { label: 'Flooded', color: STATUS_COLORS.flooded, shape: 'triangle', glyph: 'exclaim' },
  damaged: { label: 'Damaged', color: STATUS_COLORS.damaged, shape: 'diamond', glyph: 'exclaim' },
}

/** Shown for a status string the app does not recognise (the DB check should prevent this). */
export const UNKNOWN_ROAD_STATUS_STYLE: StatusStyle = {
  label: 'Unknown',
  color: STATUS_COLORS.closed,
  shape: 'circle',
  glyph: 'question',
}

export function roadStatusStyle(value: string): StatusStyle {
  return isRoadStatus(value) ? ROAD_STATUS_STYLES[value] : UNKNOWN_ROAD_STATUS_STYLE
}

/** Statuses a change to should be confirmed first, matching the mobile app's pattern for consequential admin actions. */
export function needsConfirmation(status: RoadStatus): boolean {
  return status !== 'open'
}

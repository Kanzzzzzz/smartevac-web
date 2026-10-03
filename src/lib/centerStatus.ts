// Evacuation center status: the values allowed by the
// evacuation_centers_current_status_check constraint, plus how each is shown.
// Status is never carried by color alone: every status also has a label and
// a distinct icon shape (see statusIcon.ts for the shared shape/glyph vocabulary).
import type { StatusStyle } from './statusIcon'
import { STATUS_COLORS } from '../theme/tokens'

export const CENTER_STATUSES = ['open', 'full', 'closed'] as const
export type CenterStatus = (typeof CENTER_STATUSES)[number]

export function isCenterStatus(value: string): value is CenterStatus {
  return (CENTER_STATUSES as readonly string[]).includes(value)
}

export const STATUS_STYLES: Record<CenterStatus, StatusStyle> = {
  open: { label: 'Open', color: STATUS_COLORS.open, shape: 'circle', glyph: 'check' },
  full: { label: 'Full', color: STATUS_COLORS.full, shape: 'diamond', glyph: 'exclaim' },
  closed: { label: 'Closed', color: STATUS_COLORS.closed, shape: 'square', glyph: 'cross' },
}

/** Shown for a status string the app does not recognise (the DB check should prevent this). */
export const UNKNOWN_STATUS_STYLE: StatusStyle = {
  label: 'Unknown',
  color: STATUS_COLORS.damaged,
  shape: 'circle',
  glyph: 'question',
}

export function statusStyle(value: string): StatusStyle {
  return isCenterStatus(value) ? STATUS_STYLES[value] : UNKNOWN_STATUS_STYLE
}

import type { Feature, FeatureCollection, Point } from 'geojson'
import { fetchAdminNames } from './admins'
import type { StatusStyle } from './statusIcon'
import { STATUS_COLORS } from '../theme/tokens'
import { supabase } from './supabaseClient'

// Help requests: residents ask for help from the phone (anon, through
// submit_help_request); admins read them here and work them with
// set_help_request_status. Only admins can read the table (RLS).

export const HELP_STATUSES = ['new', 'acknowledged', 'responding', 'resolved', 'cancelled'] as const
export type HelpStatus = (typeof HELP_STATUSES)[number]

/** Statuses that still need attention; a device has at most one of these. */
export const OPEN_HELP_STATUSES: readonly HelpStatus[] = ['new', 'acknowledged', 'responding']

export function isHelpStatus(value: string): value is HelpStatus {
  return (HELP_STATUSES as readonly string[]).includes(value)
}

export function isOpenHelp(status: string): boolean {
  return (OPEN_HELP_STATUSES as readonly string[]).includes(status)
}

/** Every status has its own shape + glyph and a label: never color alone. */
export const HELP_STATUS_STYLES: Record<HelpStatus, StatusStyle> = {
  new: { label: 'New', color: STATUS_COLORS.blocked, shape: 'triangle', glyph: 'exclaim' },
  acknowledged: { label: 'Acknowledged', color: STATUS_COLORS.full, shape: 'diamond', glyph: 'info' },
  responding: { label: 'Responding', color: STATUS_COLORS.flooded, shape: 'circle', glyph: 'info' },
  resolved: { label: 'Resolved', color: STATUS_COLORS.open, shape: 'circle', glyph: 'check' },
  cancelled: { label: 'Cancelled', color: STATUS_COLORS.closed, shape: 'square', glyph: 'cross' },
}

export const UNKNOWN_HELP_STATUS_STYLE: StatusStyle = { label: 'Unknown', color: STATUS_COLORS.damaged, shape: 'circle', glyph: 'question' }

export function helpStatusStyle(value: string): StatusStyle {
  return isHelpStatus(value) ? HELP_STATUS_STYLES[value] : UNKNOWN_HELP_STATUS_STYLE
}

export const HELP_TAG_LABELS: Record<string, string> = {
  trapped: 'Trapped',
  injured: 'Injured',
  stranded: 'Stranded',
  other: 'Other',
}

export function helpTagLabel(tag: string): string {
  return HELP_TAG_LABELS[tag] ?? tag
}

export interface HelpRequest {
  request_id: string
  tag: string
  note: string | null
  contact: string | null
  latitude: number
  longitude: number
  accuracyM: number | null
  fixTime: string | null
  /** The resident picked the spot on the map instead of using a GPS fix. */
  manualLocation: boolean
  status: string
  receivedAt: string
  statusAt: string | null
  statusByName: string | null
}

/** Read this many, newest first: far more than are ever open at once. */
export const HELP_REQUEST_LIMIT = 300

/** Open ones first, then newest first within each group. */
export function sortHelpRequests(requests: HelpRequest[]): HelpRequest[] {
  return [...requests].sort((a, b) => {
    const open = Number(isOpenHelp(b.status)) - Number(isOpenHelp(a.status))
    return open !== 0 ? open : new Date(b.receivedAt).getTime() - new Date(a.receivedAt).getTime()
  })
}

export async function loadHelpRequests(): Promise<HelpRequest[]> {
  const { data, error } = await supabase
    .from('help_requests')
    .select('request_id, tag, note, contact, latitude, longitude, accuracy_m, fix_time, manual_location, status, received_at, status_by, status_at')
    .order('received_at', { ascending: false })
    .limit(HELP_REQUEST_LIMIT)
  if (error) throw new Error(`Could not load help requests: ${error.message}`)
  const names = await fetchAdminNames([...new Set(data.map((r) => r.status_by).filter((id): id is string => id !== null))])
  return sortHelpRequests(
    data.map((r) => ({
      request_id: r.request_id,
      tag: r.tag,
      note: r.note,
      contact: r.contact,
      latitude: r.latitude,
      longitude: r.longitude,
      accuracyM: r.accuracy_m,
      fixTime: r.fix_time,
      manualLocation: r.manual_location,
      status: r.status,
      receivedAt: r.received_at,
      statusAt: r.status_at,
      statusByName: r.status_by ? (names.get(r.status_by) ?? null) : null,
    })),
  )
}

/** Any admin. Writes the audit row; setting the status it already has changes nothing. */
export async function setHelpRequestStatus(requestId: string, status: HelpStatus) {
  const { data, error } = await supabase.rpc('set_help_request_status', { p_request_id: requestId, p_status: status })
  if (error) throw new Error(error.message)
  const result = data?.[0]
  if (!result) throw new Error('set_help_request_status did not return a result')
  return result
}

/** What an admin can do next from a status; the rest are not offered. */
export interface HelpAction {
  status: HelpStatus
  label: string
  /** Closes the request from the resident's point of view: asks first. */
  confirm?: { title: string; description: string; confirmLabel: string }
}

export function helpActionsFor(status: string): HelpAction[] {
  if (!isOpenHelp(status)) return []
  const all: HelpAction[] = [
    { status: 'acknowledged', label: 'Acknowledge' },
    { status: 'responding', label: 'Mark responding' },
    {
      status: 'resolved',
      label: 'Mark resolved',
      confirm: {
        title: 'Mark this request resolved?',
        description: 'The resident’s phone will show that help has been handled. This is recorded in the audit log.',
        confirmLabel: 'Mark resolved',
      },
    },
    {
      status: 'cancelled',
      label: 'Dismiss as false report',
      confirm: {
        title: 'Dismiss this request as a false report?',
        description: 'It is closed as cancelled and no longer counts as open. This is recorded in the audit log.',
        confirmLabel: 'Dismiss request',
      },
    },
  ]
  // Acknowledge only makes sense from "new"; Responding from new or acknowledged.
  return all.filter((a) => {
    if (a.status === 'acknowledged') return status === 'new'
    if (a.status === 'responding') return status !== 'responding'
    return true
  })
}

/** "just now", "5 min ago", "3 h ago", "2 days ago". */
export function ageLabel(receivedAt: string, now = new Date()): string {
  const seconds = Math.max(0, Math.round((now.getTime() - new Date(receivedAt).getTime()) / 1000))
  if (seconds < 60) return 'just now'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} h ago`
  const days = Math.floor(hours / 24)
  return `${days} ${days === 1 ? 'day' : 'days'} ago`
}

export function accuracyLabel(accuracyM: number | null): string {
  return accuracyM === null ? 'accuracy unknown' : `±${Math.round(accuracyM)} m`
}

export interface HelpProps {
  request_id: string
  /** "Help needed: Trapped (New)", drawn next to the marker. */
  label: string
  tag: string
  note: string | null
  contact: string | null
  status: string
  receivedAt: string
  accuracyM: number | null
  manualLocation: boolean
}

/** Open requests as map points. */
export function helpRequestsToGeoJSON(requests: HelpRequest[]): FeatureCollection<Point, HelpProps> {
  const features: Feature<Point, HelpProps>[] = requests
    .filter((r) => isOpenHelp(r.status))
    .map((r) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [r.longitude, r.latitude] },
      properties: {
        request_id: r.request_id,
        label: `Help needed: ${helpTagLabel(r.tag)} (${helpStatusStyle(r.status).label})`,
        tag: r.tag,
        note: r.note,
        contact: r.contact,
        status: r.status,
        receivedAt: r.receivedAt,
        accuracyM: r.accuracyM,
        manualLocation: r.manualLocation,
      },
    }))
  return { type: 'FeatureCollection', features }
}

import { supabase } from './supabaseClient'
import type { LogEntryRow } from './types'

// The audit log, read from log_entries (admin_updates + admin names). It
// grows without bound, so it is read a page at a time, newest first.

export const LOG_PAGE_SIZE = 50

export const LOG_TARGET_TYPES = ['road', 'center', 'account', 'disaster', 'incident', 'help_request'] as const
export type LogTargetType = (typeof LOG_TARGET_TYPES)[number]

export interface LogEntry {
  update_id: number
  timestamp: string
  admin_id: string | null
  /** Null if the admin has no profile (log_entries is a LEFT JOIN), or no admin was recorded. */
  admin_name: string | null
  target_type: string
  target_id: string
  update_action: string
  old_value: string | null
  new_value: string | null
}

/** Where the previous page ended: the last row's sort key. */
export interface LogCursor {
  timestamp: string
  update_id: number
}

export interface LogPage {
  entries: LogEntry[]
  /** Set when there are more rows after this page. */
  next: LogCursor | null
}

/**
 * One page, newest first. Ordered by (timestamp, update_id), not timestamp
 * alone: rows written in one transaction share a timestamp (an occupancy
 * change and its automatic status row), and without a tie-breaker a page
 * could split or repeat them.
 *
 * Paged by cursor ("rows older than the last one shown"), not by offset: an
 * admin action while someone is reading would shift every offset by one and
 * make "Load more" repeat rows. One extra row is fetched to know whether
 * another page exists.
 */
export async function fetchLogPage({
  targetType,
  after,
  pageSize = LOG_PAGE_SIZE,
}: {
  targetType: LogTargetType | null
  after: LogCursor | null
  pageSize?: number
}): Promise<LogPage> {
  let query = supabase
    .from('log_entries')
    .select('update_id, timestamp, admin_id, admin_name, target_type, target_id, update_action, old_value, new_value')
    .order('timestamp', { ascending: false })
    .order('update_id', { ascending: false })
    .limit(pageSize + 1)
  if (targetType) query = query.eq('target_type', targetType)
  if (after) {
    const ts = `"${after.timestamp}"`
    query = query.or(`timestamp.lt.${ts},and(timestamp.eq.${ts},update_id.lt.${after.update_id})`)
  }
  const { data, error } = await query
  if (error) throw new Error(`Could not load the audit log: ${error.message}`)

  const rows = data.slice(0, pageSize).map(toEntry)
  const last = rows[rows.length - 1]
  return {
    entries: rows,
    next: data.length > pageSize && last ? { timestamp: last.timestamp, update_id: last.update_id } : null,
  }
}

/** A log CSV stops here rather than page on without end. */
export const LOG_RANGE_MAX = 20_000

/**
 * Every entry between `from` and `to` (inclusive), newest first, read with the
 * same cursor paging as the Log tab: pages from the newest entry until one is
 * older than `from`. `capped` is set if LOG_RANGE_MAX was reached first.
 */
export async function fetchLogRange(from: Date, to: Date, pageSize = 200): Promise<{ entries: LogEntry[]; capped: boolean }> {
  const entries: LogEntry[] = []
  let after: LogCursor | null = null
  for (;;) {
    const page = await fetchLogPage({ targetType: null, after, pageSize })
    for (const entry of page.entries) {
      const at = new Date(entry.timestamp)
      if (at > to) continue
      if (at < from) return { entries, capped: false }
      entries.push(entry)
      if (entries.length >= LOG_RANGE_MAX) return { entries, capped: true }
    }
    if (!page.next) return { entries, capped: false }
    after = page.next
  }
}

/** How many entries the Overview's "Recent activity" shows. */
export const RECENT_LOG_SIZE = 8

/** The newest entries across every target, for the Overview's "Recent activity". */
export async function fetchRecentLog(limit = RECENT_LOG_SIZE): Promise<LogEntry[]> {
  const { data, error } = await supabase
    .from('log_entries')
    .select('update_id, timestamp, admin_id, admin_name, target_type, target_id, update_action, old_value, new_value')
    .order('timestamp', { ascending: false })
    .order('update_id', { ascending: false })
    .limit(limit)
  if (error) throw new Error(`Could not load recent activity: ${error.message}`)
  return data.map(toEntry)
}

/** update_id, timestamp, target_type, target_id and update_action are NOT NULL on admin_updates. */
function toEntry(row: Pick<LogEntryRow, keyof LogEntry>): LogEntry {
  if (
    row.update_id === null ||
    row.timestamp === null ||
    row.target_type === null ||
    row.target_id === null ||
    row.update_action === null
  ) {
    throw new Error(`log_entries returned an incomplete row: ${JSON.stringify(row)}`)
  }
  return {
    update_id: row.update_id,
    timestamp: row.timestamp,
    admin_id: row.admin_id,
    admin_name: row.admin_name,
    target_type: row.target_type,
    target_id: row.target_id,
    update_action: row.update_action,
    old_value: row.old_value,
    new_value: row.new_value,
  }
}

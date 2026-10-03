import { useEffect, useState } from 'react'
import { fetchRecentLog, RECENT_LOG_SIZE, type LogEntry } from '../lib/log'
import { logAction, TARGET_LABELS } from '../lib/logActions'
import { changeText } from '../lib/logText'
import { useLiveRefresh } from '../lib/liveContext'
import { RelativeTime } from './ui/RelativeTime'
import { RetryBanner, Skeleton } from './ui/States'

/**
 * The newest audit entries (log_entries, 8 rows), read on mount and again on
 * every ledger change. A failed refresh keeps the last list on screen.
 */
export function RecentActivity() {
  const [entries, setEntries] = useState<LogEntry[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [token, setToken] = useState(0)
  const [retrying, setRetrying] = useState(false)

  useEffect(() => {
    let cancelled = false
    fetchRecentLog()
      .then((next) => {
        if (cancelled) return
        setEntries(next)
        setError(null)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err))
      })
      .finally(() => {
        if (!cancelled) setRetrying(false)
      })
    return () => {
      cancelled = true
    }
  }, [token])

  useLiveRefresh(async () => {
    setEntries(await fetchRecentLog())
    setError(null)
  })

  function retry() {
    setRetrying(true)
    setToken((n) => n + 1)
  }

  return (
    <div className="flex flex-col gap-2">
      {error && (
        <RetryBanner
          message={entries ? 'Couldn’t refresh recent activity. Showing the last list.' : `Couldn’t load recent activity: ${error}`}
          onRetry={retry}
          retrying={retrying}
        />
      )}
      {entries === null ? (
        !error && (
          // Same rows as the list below, so nothing moves when it arrives.
          <div role="status">
            <span className="sr-only">Loading recent activity…</span>
            <ol aria-hidden="true" className="divide-y divide-line">
            {Array.from({ length: RECENT_LOG_SIZE }, (_, i) => (
              <li key={i} className="flex h-12 flex-col justify-center gap-1">
                <Skeleton className="h-4 w-48" />
                <Skeleton className="h-3 w-64" />
              </li>
            ))}
            </ol>
          </div>
        )
      ) : entries.length === 0 ? (
        <p className="text-sm text-ink-muted">No changes recorded yet.</p>
      ) : (
        <ol className="divide-y divide-line">
          {entries.map((entry) => {
            const action = logAction(entry.update_action)
            const change = changeText(action?.values, entry.old_value, entry.new_value)
            return (
              <li key={entry.update_id} className="flex h-12 flex-col justify-center">
                <p className="flex min-w-0 items-baseline gap-2 text-sm">
                  <span className="min-w-0 truncate font-semibold text-ink">{action?.label ?? entry.update_action}</span>
                  <RelativeTime iso={entry.timestamp} className="ml-auto shrink-0 text-xs text-ink-muted" />
                </p>
                <p className="truncate text-xs text-ink-muted">
                  {TARGET_LABELS[entry.target_type] ?? entry.target_type}
                  {change && ` · ${change}`}
                  {` · ${entry.admin_name ?? 'unknown admin'}`}
                </p>
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}

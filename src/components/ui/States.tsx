import type { ReactNode } from 'react'
import { CircleAlert, Inbox, RefreshCw, type LucideIcon } from 'lucide-react'
import { Button } from './Button'

/** A grey placeholder block. Pulses unless reduced motion is on (index.css). */
export function Skeleton({ className = 'h-4 w-full' }: { className?: string }) {
  return <div aria-hidden="true" className={`animate-pulse rounded-control bg-sunken ${className}`} />
}

/** Placeholder rows while a list loads, announced once as `label`. */
export function SkeletonRows({ label, rows = 4, rowClassName = 'h-16' }: { label: string; rows?: number; rowClassName?: string }) {
  return (
    <div role="status" className="flex flex-col gap-2">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className={`w-full ${rowClassName}`} />
      ))}
    </div>
  )
}

/** Nothing to show, said calmly. */
export function EmptyState({
  title,
  description,
  icon: Icon = Inbox,
  action,
}: {
  title: string
  description?: ReactNode
  icon?: LucideIcon
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-panel border border-dashed border-line-strong bg-surface px-6 py-8 text-center">
      <Icon aria-hidden="true" className="h-6 w-6 text-ink-muted" strokeWidth={1.75} />
      <p className="text-base font-semibold text-ink">{title}</p>
      {description && <p className="max-w-md text-sm text-ink-muted">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}

/**
 * A load that failed with nothing to show instead: what happened, the
 * server's own words, what to do, and a way to try again.
 */
export function ErrorState({
  title,
  detail,
  hint = 'Check the internet connection, then try again.',
  onRetry,
  retrying = false,
}: {
  /** What happened, e.g. "Couldn't load the centers". */
  title: string
  /** The server's message. */
  detail?: string | null
  /** How to fix it. */
  hint?: ReactNode
  onRetry?: () => void
  retrying?: boolean
}) {
  return (
    <div role="alert" className="flex gap-3 rounded-panel border border-status-blocked bg-status-blocked-bg px-4 py-3">
      <CircleAlert aria-hidden="true" className="mt-px h-5 w-5 shrink-0 text-status-blocked" strokeWidth={2} />
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-ink">{title}</p>
        {detail && <p className="mt-1 break-words text-sm text-ink">{detail}</p>}
        {hint && <p className="mt-1 text-sm text-ink">{hint}</p>}
        {onRetry && (
          <Button className="mt-3" icon={RefreshCw} onClick={onRetry} pending={retrying} pendingLabel="Trying again…">
            Try again
          </Button>
        )}
      </div>
    </div>
  )
}

/**
 * A refresh failed but older data is still on screen: one line that says
 * so, and a retry. Calmer than ErrorState on purpose.
 */
export function RetryBanner({
  message,
  onRetry,
  retrying = false,
  className = '',
}: {
  message: ReactNode
  onRetry?: () => void
  retrying?: boolean
  className?: string
}) {
  return (
    <div
      role="status"
      className={`flex flex-wrap items-center gap-3 rounded-panel border border-status-full bg-status-full-bg px-4 py-2 text-sm text-ink ${className}`}
    >
      <CircleAlert aria-hidden="true" className="h-4 w-4 shrink-0 text-status-full" strokeWidth={2} />
      <p className="min-w-0 flex-1">{message}</p>
      {onRetry && (
        <Button size="sm" variant="quiet" icon={RefreshCw} onClick={onRetry} pending={retrying} pendingLabel="Trying again…">
          Try again
        </Button>
      )}
    </div>
  )
}

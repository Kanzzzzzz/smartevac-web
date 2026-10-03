import { CircleAlert, CircleCheck, X } from 'lucide-react'
import type { Feedback } from '../lib/useAdminAction'

/** The server's answer to the last change, until dismissed or replaced. Icon and words, never color alone. */
export function FeedbackBanner({
  feedback,
  onDismiss,
  className = '',
}: {
  feedback: Feedback
  onDismiss: () => void
  className?: string
}) {
  const error = feedback.type === 'error'
  const Icon = error ? CircleAlert : CircleCheck
  return (
    <div
      role={error ? 'alert' : 'status'}
      data-overlay="banner"
      className={`flex items-start gap-3 rounded-panel border py-2 pl-3 pr-2 text-sm text-ink ${
        error ? 'border-status-blocked bg-status-blocked-bg' : 'border-status-open bg-status-open-bg'
      } ${className}`}
    >
      <Icon aria-hidden="true" className={`mt-px h-5 w-5 shrink-0 ${error ? 'text-status-blocked' : 'text-status-open'}`} strokeWidth={2} />
      <p className="min-w-0 flex-1 py-px">
        <span className="sr-only">{error ? 'Error: ' : 'Done: '}</span>
        {feedback.message}
      </p>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss message"
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-control text-ink hover:bg-surface"
      >
        <X aria-hidden="true" className="h-4 w-4" />
      </button>
    </div>
  )
}

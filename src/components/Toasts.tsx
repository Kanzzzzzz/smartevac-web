import { Flame, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { SosIcon } from './TopBar'
import { Button } from './ui/Button'
import { RelativeTime } from './ui/RelativeTime'
import type { Toast } from '../lib/useArrivalAlerts'

/** Shown at once; older ones fold into "+N more" until the newer ones are dismissed. */
const MAX_VISIBLE = 3

/**
 * Arrival toasts, bottom right, above the map's panels and below dialogs.
 * They stay until dismissed or viewed: an operator who stepped away still
 * sees them. Each is announced to screen readers as it appears.
 */
export function ToastStack({ toasts, onDismiss, onDismissAll }: { toasts: Toast[]; onDismiss: (id: string) => void; onDismissAll: () => void }) {
  const navigate = useNavigate()
  if (toasts.length === 0) return null
  const visible = toasts.slice(-MAX_VISIBLE).reverse()
  const hidden = toasts.length - visible.length
  return (
    <section aria-label="Notifications" data-print="hide" className="fixed bottom-4 right-4 z-40 flex w-96 max-w-full flex-col gap-2">
      {visible.map((toast) => (
        <div key={toast.id} role="alert" className="toast-in flex gap-3 rounded-panel border border-line-strong bg-surface p-4 shadow-overlay">
          {toast.kind === 'help' ? (
            <SosIcon className="mt-px h-6 w-6" />
          ) : (
            <Flame aria-hidden="true" className="mt-px h-6 w-6 shrink-0 text-status-blocked" strokeWidth={2.25} />
          )}
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-ink">{toast.title}</p>
            <p className="mt-1 line-clamp-2 text-sm text-ink">{toast.detail}</p>
            <div className="mt-3 flex items-center gap-3">
              <Button
                onClick={() => {
                  onDismiss(toast.id)
                  navigate(toast.href)
                }}
              >
                View
              </Button>
              <RelativeTime iso={toast.at} className="text-xs text-ink-muted" />
            </div>
          </div>
          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            aria-label={`Dismiss: ${toast.title}`}
            className="-mr-1 -mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-control text-ink-muted hover:bg-sunken hover:text-ink"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>
      ))}
      {toasts.length > 1 && (
        <div className="flex items-center justify-end gap-3 text-sm text-ink-muted">
          {hidden > 0 && <span className="tabular-nums">+{hidden} more</span>}
          <Button size="sm" variant="secondary" onClick={onDismissAll}>
            Dismiss all
          </Button>
        </div>
      )}
    </section>
  )
}

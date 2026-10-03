import { useEffect, useRef, type ReactNode } from 'react'
import { Button } from './ui/Button'

/**
 * A yes/no confirmation for a consequential admin action, matching the
 * mobile app's showConfirmDialog. Escape cancels. Cancel, the safe choice,
 * is focused on open, so a stray Enter never confirms. While the server
 * works the confirm button shows `pendingLabel`; the dialog closes only on
 * the server's answer.
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  pendingLabel = 'Saving…',
  busy = false,
  onConfirm,
  onCancel,
}: {
  open: boolean
  title: string
  description?: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  pendingLabel?: string
  busy?: boolean
  onConfirm: () => void
  onCancel: () => void
}) {
  const cancelRef = useRef<HTMLButtonElement>(null)
  // Keeps the keydown listener's closure current without re-attaching it
  // (and re-stealing focus) on every parent re-render. Updated in its own
  // effect, which runs after every render, rather than during render.
  const onCancelRef = useRef(onCancel)
  useEffect(() => {
    onCancelRef.current = onCancel
  })

  useEffect(() => {
    if (!open) return
    cancelRef.current?.focus()
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !busy) onCancelRef.current()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open, busy])

  if (!open) return null

  return (
    <div className="scrim fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        className="max-h-full w-full max-w-md overflow-y-auto rounded-panel bg-surface p-6 shadow-overlay"
      >
        <h2 id="confirm-dialog-title" className="text-lg font-semibold text-ink">
          {title}
        </h2>
        {description && <div className="mt-2 text-base text-ink">{description}</div>}
        <div className="mt-6 flex justify-end gap-3">
          <Button ref={cancelRef} size="md" onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </Button>
          <Button variant="primary" size="md" onClick={onConfirm} pending={busy} pendingLabel={pendingLabel}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  )
}

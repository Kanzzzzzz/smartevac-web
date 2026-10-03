import { useState, type ReactNode } from 'react'
import { ConfirmDialog } from '../components/ConfirmDialog'

export interface Feedback {
  type: 'success' | 'error'
  message: string
}

/** One admin change: what it is, whether to ask first, and how to perform it. */
export interface AdminAction {
  /** What is being changed; reported as busyKey while the change is in flight. */
  key: string
  /** How to name it in an error, e.g. "Locsin Street, segment 2 of 5". */
  label: string
  /** When set, the change waits for the admin to confirm. */
  confirm?: { title: string; description: ReactNode; confirmLabel: string; pendingLabel?: string }
  /**
   * Calls the RPC; resolves to the success message to show, or to a Feedback
   * when the change saved but a follow-up step (e.g. a push alert) failed.
   */
  run: () => Promise<string | Feedback>
}

/**
 * The single admin-change flow behind Roads, the Overview map and Centers:
 * optionally confirm, run one RPC, report the outcome, then let the caller
 * reload from the server so the view shows what the database now holds.
 * One change at a time: requests made while another is in flight are ignored.
 */
export function useAdminAction(refresh: () => Promise<void>) {
  const [pending, setPending] = useState<AdminAction | null>(null)
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<Feedback | null>(null)

  async function apply(action: AdminAction) {
    setBusyKey(action.key)
    setFeedback(null)
    let outcome: Feedback
    try {
      const result = await action.run()
      outcome = typeof result === 'string' ? { type: 'success', message: result } : result
    } catch (err) {
      setFeedback({ type: 'error', message: `Could not update ${action.label}: ${errorMessage(err)}` })
      setBusyKey(null)
      setPending(null)
      return
    }

    // Close the dialog as soon as the change is saved; the item stays
    // marked busy (and other changes wait) until the refresh lands.
    setPending(null)
    setFeedback(outcome)

    // The change already succeeded; a failure past this point only means
    // the view could not refresh itself, not that the update failed.
    try {
      await refresh()
    } catch (err) {
      setFeedback({ type: 'error', message: `${outcome.message} But the view could not refresh: ${errorMessage(err)}` })
    } finally {
      setBusyKey(null)
    }
  }

  function request(action: AdminAction) {
    if (busyKey !== null) return
    if (action.confirm) setPending(action)
    else void apply(action)
  }

  const confirmDialog = (
    <ConfirmDialog
      open={pending !== null}
      title={pending?.confirm?.title ?? ''}
      description={pending?.confirm?.description}
      confirmLabel={pending?.confirm?.confirmLabel}
      pendingLabel={pending?.confirm?.pendingLabel}
      busy={pending !== null && busyKey === pending.key}
      onConfirm={() => {
        if (pending) void apply(pending)
      }}
      onCancel={() => setPending(null)}
    />
  )

  return { request, busyKey, feedback, dismissFeedback: () => setFeedback(null), confirmDialog }
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

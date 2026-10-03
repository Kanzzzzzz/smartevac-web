import { createContext, useContext, useEffect, useRef } from 'react'
import { mergeReasons, type LiveReason } from './arrivals'

/** While the Realtime channel is down, the dashboard falls back to polling this often. */
export const LIVE_FALLBACK_POLL_MS = 10_000
/** A burst of ledger changes (one admin action bumps it several times) refetches once. */
export const LIVE_DEBOUNCE_MS = 500

export interface LiveValue {
  /** True while the Realtime channel is subscribed. */
  connected: boolean
  /** Called (debounced) after a ledger_meta change, on reconnect, and by the fallback poll, with why. */
  onLedger: (listener: (reason: LiveReason) => void) => () => void
  /** Called right after a help_requests change, on reconnect, and by the fallback poll, with why. */
  onHelp: (listener: (reason: LiveReason) => void) => () => void
}

export const LiveContext = createContext<LiveValue | null>(null)

export function useLive(): LiveValue {
  const value = useContext(LiveContext)
  if (!value) throw new Error('useLive must be used inside LiveProvider')
  return value
}

/**
 * Runs [refetch] whenever the shared ledger changes. A page passes the same
 * loader it already uses and applies the result without touching its own
 * inputs, popups or dialogs. Runs never overlap: a change that arrives while
 * one is in flight triggers exactly one more run afterwards. Errors are left
 * to the next change (or the poll): the last good data stays on screen.
 * `refetch` is told why it runs (triggers folded into one run are merged).
 */
export function useLiveRefresh(refetch: (reason: LiveReason) => Promise<unknown> | void): void {
  const { onLedger } = useLive()
  const latest = useRef(refetch)
  useEffect(() => {
    latest.current = refetch
  })
  useEffect(() => {
    let alive = true
    let running = false
    let again = false
    let pending: LiveReason | null = null
    async function run(reason: LiveReason) {
      pending = mergeReasons(pending, reason)
      if (running) {
        again = true
        return
      }
      running = true
      try {
        do {
          again = false
          const why = pending ?? 'change'
          pending = null
          await latest.current(why)
        } while (again && alive)
      } catch {
        // Keep the data already shown.
      } finally {
        running = false
      }
    }
    const off = onLedger((reason) => void run(reason))
    return () => {
      alive = false
      off()
    }
  }, [onLedger])
}

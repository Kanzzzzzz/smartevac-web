import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { supabase } from './supabaseClient'
import { mergeReasons, type LiveReason } from './arrivals'
import { LIVE_DEBOUNCE_MS, LIVE_FALLBACK_POLL_MS, LiveContext, type LiveValue } from './liveContext'

type Listeners = Set<(reason: LiveReason) => void>

function fire(listeners: Listeners, reason: LiveReason) {
  for (const listener of [...listeners]) listener(reason)
}

/**
 * The dashboard's one Realtime channel: ledger_meta changes (roads, centers,
 * alerts) and help_requests changes (visible to admins only, enforced by RLS).
 * Pages subscribe through useLiveRefresh and the help provider through onHelp.
 * While the channel is not subscribed, a 10 s poll fires the same listeners.
 */
export function LiveProvider({
  children,
  enabled = true,
  pollMs = LIVE_FALLBACK_POLL_MS,
  debounceMs = LIVE_DEBOUNCE_MS,
}: {
  children: ReactNode
  /** False until the signed-in user is known to be an admin. */
  enabled?: boolean
  pollMs?: number
  debounceMs?: number
}) {
  const [connected, setConnected] = useState(false)
  const ledger = useRef<Listeners>(new Set())
  const help = useRef<Listeners>(new Set())

  useEffect(() => {
    if (!enabled) return
    let timer: number | undefined
    // A burst folds into one call; a catch-up anywhere in it wins (see mergeReasons).
    let pending: LiveReason | null = null
    const scheduleLedger = (reason: LiveReason) => {
      pending = mergeReasons(pending, reason)
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        const why = pending ?? 'change'
        pending = null
        fire(ledger.current, why)
      }, debounceMs)
    }
    const channel = supabase
      .channel(`dashboard-live-${crypto.randomUUID()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ledger_meta' }, () => scheduleLedger('change'))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'help_requests' }, () => fire(help.current, 'change'))
      .subscribe((status) => {
        const up = status === 'SUBSCRIBED'
        setConnected(up)
        // Changes made while the channel was down were not delivered: catch up.
        if (up) {
          scheduleLedger('catch-up')
          fire(help.current, 'catch-up')
        }
      })
    return () => {
      window.clearTimeout(timer)
      setConnected(false)
      void supabase.removeChannel(channel)
    }
  }, [enabled, debounceMs])

  useEffect(() => {
    if (!enabled || connected) return
    const timer = window.setInterval(() => {
      fire(ledger.current, 'poll')
      fire(help.current, 'poll')
    }, pollMs)
    return () => window.clearInterval(timer)
  }, [enabled, connected, pollMs])

  // Stable, so a connection change never re-registers a page's listener.
  const register = useMemo(
    () => ({
      onLedger: (listener: (reason: LiveReason) => void) => {
        ledger.current.add(listener)
        return () => void ledger.current.delete(listener)
      },
      onHelp: (listener: (reason: LiveReason) => void) => {
        help.current.add(listener)
        return () => void help.current.delete(listener)
      },
    }),
    [],
  )
  const value = useMemo<LiveValue>(() => ({ connected, ...register }), [connected, register])
  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>
}

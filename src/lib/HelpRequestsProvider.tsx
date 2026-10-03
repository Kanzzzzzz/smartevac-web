import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { announces, newArrivals, type LoadReason } from './arrivals'
import { isOpenHelp, loadHelpRequests, type HelpRequest } from './helpRequests'
import { HelpRequestsContext, type HelpRequestsValue } from './helpRequestsContext'
import { useLive } from './liveContext'

type ArrivalListener = (requests: HelpRequest[]) => void

/**
 * One reader for the whole dashboard (the Help tab, the Overview map layer
 * and the tab's count all read it). Reads on mount and whenever the live
 * channel reports a help_requests change (or its fallback poll fires); never
 * two reads at once; a failed read keeps the last list and reports the error
 * until the next one succeeds.
 *
 * It also reports arrivals: open requests that were not in the last list,
 * when the read came from the live channel (see arrivals.ts). The first read
 * and a reconnect catch-up only set the baseline.
 */
export function HelpRequestsProvider({
  children,
  enabled = true,
}: {
  children: ReactNode
  /** False until the signed-in user is known to be an admin: nothing is read before. */
  enabled?: boolean
}) {
  const [requests, setRequests] = useState<HelpRequest[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const inFlight = useRef<Promise<void> | null>(null)
  /** A live event that arrived mid-read: that read may predate it, so read once more. */
  const queued = useRef<LoadReason | null>(null)
  /** Ids in the last list that loaded; null until the first one. */
  const known = useRef<Set<string> | null>(null)
  const arrivalListeners = useRef(new Set<ArrivalListener>())
  const mounted = useRef(true)
  const { onHelp } = useLive()

  // A named function so the queued re-run can call it.
  const load = useCallback(function load(reason: LoadReason): Promise<void> {
    if (inFlight.current) {
      if (announces(reason)) queued.current = reason
      return inFlight.current
    }
    setLoading(true)
    const run = loadHelpRequests()
      .then((next) => {
        if (!mounted.current) return
        const arrivals = newArrivals(known.current, next, (r) => r.request_id, reason).filter((r) => isOpenHelp(r.status))
        known.current = new Set(next.map((r) => r.request_id))
        setRequests(next)
        setError(null)
        if (arrivals.length > 0) for (const listener of [...arrivalListeners.current]) listener(arrivals)
      })
      .catch((err: unknown) => {
        if (mounted.current) setError(err instanceof Error ? err.message : String(err))
      })
      .finally(() => {
        inFlight.current = null
        if (mounted.current) setLoading(false)
        const again = queued.current
        queued.current = null
        if (again && mounted.current) void load(again)
      })
    inFlight.current = run
    return run
  }, [])

  // What pages call (Reload, after an action): never announces.
  const refresh = useCallback(() => load('manual'), [load])

  useEffect(() => {
    mounted.current = true
    if (!enabled) return
    void load('initial')
    const off = onHelp((reason) => void load(reason))
    return () => {
      mounted.current = false
      off()
    }
  }, [load, onHelp, enabled])

  const onArrivals = useCallback((listener: ArrivalListener) => {
    arrivalListeners.current.add(listener)
    return () => void arrivalListeners.current.delete(listener)
  }, [])

  const value = useMemo<HelpRequestsValue>(
    () => ({ requests, error, loading, newCount: requests?.filter((r) => r.status === 'new').length ?? 0, refresh, onArrivals }),
    [requests, error, loading, refresh, onArrivals],
  )
  return <HelpRequestsContext.Provider value={value}>{children}</HelpRequestsContext.Provider>
}

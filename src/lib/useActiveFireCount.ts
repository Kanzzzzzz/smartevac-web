import { useEffect, useRef, useState } from 'react'
import { fireMarkersToInspect } from './arrivals'
import { countActiveIncidents, loadActiveIncidents, type IncidentMarker } from './incidents'
import { useLiveRefresh } from './liveContext'

/**
 * Active fire markers, for the top bar: counted on mount and again on every
 * ledger change (placing or clearing a marker bumps the ledger), through the
 * shared live provider. A failed count keeps the last one; null until the
 * first count arrives.
 *
 * When the count goes up on a live event, the newest markers are read (the
 * existing marker query, only then) and the ones another admin placed are
 * handed to `onArrivals`. The first count and a reconnect catch-up only set
 * the baseline; the signed-in admin's own markers are never announced.
 */
export function useActiveFireCount(
  enabled: boolean,
  userId: string | null,
  onArrivals: (markers: IncidentMarker[]) => void,
): number | null {
  const [count, setCount] = useState<number | null>(null)
  const last = useRef<number | null>(null)
  /** Markers already looked at, so a marker is announced once at most. */
  const seen = useRef(new Set<number>())
  const announce = useRef(onArrivals)
  useEffect(() => {
    announce.current = onArrivals
  })

  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    countActiveIncidents()
      .then((n) => {
        if (cancelled) return
        last.current = n
        setCount(n)
      })
      .catch(() => {
        // The next ledger change (or the fallback poll) tries again.
      })
    return () => {
      cancelled = true
    }
  }, [enabled])

  useLiveRefresh(async (reason) => {
    if (!enabled) return
    const n = await countActiveIncidents()
    const inspect = fireMarkersToInspect(last.current, n, reason)
    last.current = n
    setCount(n)
    if (inspect === 0) return
    // Newest first; the increase is how many of them can be new.
    const newest = (await loadActiveIncidents()).slice(0, inspect)
    const arrivals = newest.filter((m) => !seen.current.has(m.marker_id) && m.createdBy !== userId)
    for (const m of newest) seen.current.add(m.marker_id)
    if (arrivals.length > 0) announce.current(arrivals)
  })

  return count
}

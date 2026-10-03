import { useCallback, useEffect, useState } from 'react'
import { loadDisasterState, type DisasterState } from './disaster'
import { useLiveRefresh } from './liveContext'

export interface DisasterStateValue {
  /** null until the first load. */
  state: DisasterState | null
  error: string | null
  retrying: boolean
  retry: () => void
  /** When the state last arrived from the server. */
  loadedAt: Date | null
}

/**
 * The municipality-wide active hazard, for the shell (top bar and the rail's
 * Alerts marker). Read on mount, again on every ledger change, and on retry.
 * A failed read keeps the last state and reports the error. Read-only: the
 * Alerts page is where a commander changes it.
 */
export function useDisasterState(enabled: boolean): DisasterStateValue {
  const [state, setState] = useState<DisasterState | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [token, setToken] = useState(0)
  const [retrying, setRetrying] = useState(false)
  const [loadedAt, setLoadedAt] = useState<Date | null>(null)

  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    loadDisasterState()
      .then((next) => {
        if (cancelled) return
        setState(next)
        setError(null)
        setLoadedAt(new Date())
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
  }, [token, enabled])

  useLiveRefresh(async () => {
    if (!enabled) return
    const next = await loadDisasterState()
    setState(next)
    setError(null)
    setLoadedAt(new Date())
  })

  const retry = useCallback(() => {
    setRetrying(true)
    setToken((n) => n + 1)
  }, [])

  return { state, error, retrying, retry, loadedAt }
}

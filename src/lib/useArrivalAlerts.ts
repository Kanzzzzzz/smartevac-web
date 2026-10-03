import { useCallback, useEffect, useRef, useState } from 'react'
import { playChime, unlockAudio } from './chime'
import { helpTagLabel, type HelpRequest } from './helpRequests'
import { incidentLabel, type IncidentMarker } from './incidents'
import { preferenceStore, usePreference } from './usePreference'

export interface Toast {
  id: string
  kind: 'help' | 'fire'
  /** "New help request: Trapped", "Fire reported by Test Admin". */
  title: string
  detail: string
  /** Where "View" goes. */
  href: string
  at: string
}

export function helpToast(request: HelpRequest): Toast {
  return {
    id: `help:${request.request_id}`,
    kind: 'help',
    title: `New help request: ${helpTagLabel(request.tag)}`,
    detail: request.note ?? 'No note.',
    href: '/help',
    at: request.receivedAt,
  }
}

export function fireToast(marker: IncidentMarker): Toast {
  return {
    id: `fire:${marker.marker_id}`,
    kind: 'fire',
    title: `Fire reported by ${marker.createdByName ?? 'another admin'}`,
    detail: marker.note ?? `${incidentLabel(marker, preferenceStore.get('clock'))}. No note.`,
    href: '/alerts',
    at: marker.createdAt,
  }
}

/**
 * The shell's arrival toasts and the optional chime. Callers only push what
 * arrivals.ts already decided is new (live, not first load or catch-up, not
 * the admin's own); one push chimes once at most, and the chime itself is
 * throttled to one per 10 seconds.
 */
export function useArrivalAlerts() {
  const [toasts, setToasts] = useState<Toast[]>([])
  const [soundOn] = usePreference('soundAlerts')
  const soundRef = useRef(soundOn)
  useEffect(() => {
    soundRef.current = soundOn
  })

  // Reloaded with sound already on: the browser keeps audio suspended until
  // the first click or key press, which unlocks it.
  useEffect(() => {
    if (!soundOn) return
    const unlock = () => unlockAudio()
    document.addEventListener('pointerdown', unlock, { once: true })
    document.addEventListener('keydown', unlock, { once: true })
    return () => {
      document.removeEventListener('pointerdown', unlock)
      document.removeEventListener('keydown', unlock)
    }
  }, [soundOn])

  const push = useCallback((items: Toast[]) => {
    if (items.length === 0) return
    setToasts((current) => {
      const ids = new Set(current.map((t) => t.id))
      return [...current, ...items.filter((t) => !ids.has(t.id))]
    })
    if (soundRef.current) playChime()
  }, [])

  const dismiss = useCallback((id: string) => setToasts((current) => current.filter((t) => t.id !== id)), [])
  const dismissAll = useCallback(() => setToasts([]), [])
  /** Help toasts go once their request is closed (resolved, dismissed, or cancelled by the resident). */
  const keepHelp = useCallback((openIds: ReadonlySet<string>) => {
    setToasts((current) => {
      const next = current.filter((t) => t.kind !== 'help' || openIds.has(t.id.slice('help:'.length)))
      return next.length === current.length ? current : next
    })
  }, [])

  return { toasts, push, dismiss, dismissAll, keepHelp }
}

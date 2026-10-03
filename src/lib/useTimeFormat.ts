import { useMemo } from 'react'
import { formatClockTime, formatDayHeading, formatExact, formatFull } from './timeFormat'
import { usePreference } from './usePreference'

/** The time preferences and the shared formatter bound to them; re-renders when either changes. */
export function useTimeFormat() {
  const [display] = usePreference('timeDisplay')
  const [clock] = usePreference('clock')
  return useMemo(
    () => ({
      display,
      clock,
      /** "3:42 PM" today, "2 Oct, 3:42 PM" otherwise. */
      exact: (iso: string, now?: Date) => formatExact(iso, clock, now),
      /** "3 Oct 2026, 3:42:05 PM", for hover text. */
      full: (iso: string) => formatFull(iso, clock),
      /** "3:42 PM" / "15:42". */
      time: (iso: string) => formatClockTime(iso, clock),
      day: (iso: string, now?: Date) => formatDayHeading(iso, now),
    }),
    [display, clock],
  )
}

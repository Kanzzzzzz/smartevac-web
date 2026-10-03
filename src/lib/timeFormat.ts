// The one place times are formatted. A fixed locale and the Janiuay time zone,
// so the same moment reads the same on every computer whatever its operating
// system says; the 12- or 24-hour clock comes from the preference. Pure and
// import-free (tested). Relative ages ("4 min ago") are ageLabel in
// helpRequests.ts; RelativeTime picks between the two.

export type Clock = '12h' | '24h'

export const TIME_ZONE = 'Asia/Manila'
const LOCALE = 'en-PH'

function parts(iso: string | Date, options: Intl.DateTimeFormatOptions): Record<string, string> {
  const out: Record<string, string> = {}
  for (const p of new Intl.DateTimeFormat(LOCALE, { timeZone: TIME_ZONE, ...options }).formatToParts(new Date(iso))) out[p.type] = p.value
  return out
}

/** "2026-10-03": the calendar day in Janiuay, for grouping and "same day" checks. */
export function dayKey(iso: string | Date): string {
  const p = parts(iso, { year: 'numeric', month: '2-digit', day: '2-digit' })
  return `${p.year}-${p.month}-${p.day}`
}

/** "3:42 PM" or "15:42". */
export function formatClockTime(iso: string | Date, clock: Clock, seconds = false): string {
  const p = parts(iso, { hour: 'numeric', minute: '2-digit', ...(seconds ? { second: '2-digit' } : {}), hourCycle: clock === '24h' ? 'h23' : 'h12' })
  const time = `${clock === '24h' ? p.hour.padStart(2, '0') : p.hour}:${p.minute}${seconds ? `:${p.second}` : ''}`
  return clock === '24h' ? time : `${time} ${p.dayPeriod.toUpperCase()}`
}

/** "3 Oct" (with the year when it is not this year). */
export function formatDate(iso: string | Date, now: Date = new Date()): string {
  const p = parts(iso, { day: 'numeric', month: 'short', year: 'numeric' })
  const sameYear = dayKey(iso).slice(0, 4) === dayKey(now).slice(0, 4)
  return sameYear ? `${p.day} ${p.month}` : `${p.day} ${p.month} ${p.year}`
}

/** The exact time, short: "3:42 PM" today, otherwise "2 Oct, 3:42 PM". */
export function formatExact(iso: string | Date, clock: Clock, now: Date = new Date()): string {
  const time = formatClockTime(iso, clock)
  return dayKey(iso) === dayKey(now) ? time : `${formatDate(iso, now)}, ${time}`
}

/** The full exact time, for hover text: "3 Oct 2026, 3:42:05 PM". */
export function formatFull(iso: string | Date, clock: Clock): string {
  const p = parts(iso, { day: 'numeric', month: 'short', year: 'numeric' })
  return `${p.day} ${p.month} ${p.year}, ${formatClockTime(iso, clock, true)}`
}

/** A day heading: "Today", "Yesterday", or "Monday, 28 September" (plus the year when not this year). */
export function formatDayHeading(iso: string | Date, now: Date = new Date()): string {
  const key = dayKey(iso)
  if (key === dayKey(now)) return 'Today'
  if (key === dayKey(new Date(now.getTime() - 86_400_000))) return 'Yesterday'
  const p = parts(iso, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const sameYear = key.slice(0, 4) === dayKey(now).slice(0, 4)
  return `${p.weekday}, ${p.day} ${p.month}${sameYear ? '' : ` ${p.year}`}`
}

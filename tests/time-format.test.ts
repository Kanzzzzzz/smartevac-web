// The shared time formatter (src/lib/timeFormat.ts): fixed locale and time zone, 12/24-hour clock.
import { describe, expect, it } from 'vitest'
import { dayKey, formatClockTime, formatDayHeading, formatExact, formatFull } from '../src/lib/timeFormat.ts'

// 07:42:05 UTC is 3:42:05 PM in Janiuay (UTC+8), whatever the machine's own zone.
const AT = '2026-10-03T07:42:05Z'
const SAME_DAY = new Date('2026-10-03T12:00:00Z')

describe('timeFormat', () => {
  it('formats the clock in Janiuay time, 12- or 24-hour', () => {
    expect(formatClockTime(AT, '12h')).toBe('3:42 PM')
    expect(formatClockTime(AT, '24h')).toBe('15:42')
    expect(formatClockTime('2026-10-03T00:05:00Z', '24h')).toBe('08:05')
  })

  it('shows the date only when it is not today', () => {
    expect(formatExact(AT, '24h', SAME_DAY)).toBe('15:42')
    expect(formatExact(AT, '12h', new Date('2026-10-05T03:00:00Z'))).toBe('3 Oct, 3:42 PM')
    expect(formatExact(AT, '12h', new Date('2027-01-05T03:00:00Z'))).toBe('3 Oct 2026, 3:42 PM')
  })

  it('gives a full time for hover text', () => {
    expect(formatFull(AT, '24h')).toBe('3 Oct 2026, 15:42:05')
    expect(formatFull(AT, '12h')).toBe('3 Oct 2026, 3:42:05 PM')
  })

  it('groups by the Janiuay calendar day', () => {
    // 17:00 UTC on the 2nd is already 1 AM on the 3rd in Janiuay.
    expect(dayKey('2026-10-02T17:00:00Z')).toBe('2026-10-03')
    expect(formatDayHeading(AT, SAME_DAY)).toBe('Today')
    expect(formatDayHeading('2026-10-02T03:00:00Z', SAME_DAY)).toBe('Yesterday')
    expect(formatDayHeading('2026-09-28T03:00:00Z', SAME_DAY)).toBe('Monday, 28 September')
  })
})

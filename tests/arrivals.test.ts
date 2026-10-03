// Trigger logic for arrival toasts and chimes (src/lib/arrivals.ts).
import { describe, expect, it } from 'vitest'
import { canChime, CHIME_GAP_MS, fireMarkersToInspect, mergeReasons, newArrivals } from '../src/lib/arrivals.ts'

type Req = { id: string; by?: string }
const idOf = (r: Req) => r.id
const list = (...ids: string[]): Req[] => ids.map((id) => ({ id }))

describe('newArrivals', () => {
  it('announces nothing on the first load: it only sets the baseline', () => {
    expect(newArrivals(null, list('a', 'b'), idOf, 'initial')).toEqual([])
    // Even if the first load happens to be triggered by a live event.
    expect(newArrivals(null, list('a', 'b'), idOf, 'change')).toEqual([])
  })

  it('announces nothing on a reconnect catch-up, even with new items', () => {
    expect(newArrivals(new Set(['a']), list('a', 'b', 'c'), idOf, 'catch-up')).toEqual([])
  })

  it('announces nothing on Reload or after the admin’s own action', () => {
    expect(newArrivals(new Set(['a']), list('a', 'b'), idOf, 'manual')).toEqual([])
  })

  it('announces only items that are new since the last list, on a live change or poll', () => {
    expect(newArrivals(new Set(['a', 'b']), list('c', 'a', 'b'), idOf, 'change')).toEqual(list('c'))
    expect(newArrivals(new Set(['a']), list('a', 'd'), idOf, 'poll')).toEqual(list('d'))
    expect(newArrivals(new Set(['a', 'b']), list('b'), idOf, 'change')).toEqual([])
  })

  it('drops the signed-in admin’s own items', () => {
    const next: Req[] = [{ id: 'x', by: 'me' }, { id: 'y', by: 'someone' }]
    expect(newArrivals(new Set<string>(), next, idOf, 'change', (r) => r.by === 'me')).toEqual([{ id: 'y', by: 'someone' }])
  })
})

describe('mergeReasons', () => {
  it('lets a catch-up silence a batch, and a change beat a poll', () => {
    expect(mergeReasons('change', 'catch-up')).toBe('catch-up')
    expect(mergeReasons('catch-up', 'poll')).toBe('catch-up')
    expect(mergeReasons('poll', 'change')).toBe('change')
    expect(mergeReasons(null, 'poll')).toBe('poll')
  })
})

describe('fireMarkersToInspect', () => {
  it('looks at the increase only on a live event with a known previous count', () => {
    expect(fireMarkersToInspect(null, 3, 'change')).toBe(0)
    expect(fireMarkersToInspect(1, 3, 'catch-up')).toBe(0)
    expect(fireMarkersToInspect(1, 3, 'manual')).toBe(0)
    expect(fireMarkersToInspect(1, 3, 'change')).toBe(2)
    expect(fireMarkersToInspect(1, 2, 'poll')).toBe(1)
    expect(fireMarkersToInspect(3, 2, 'change')).toBe(0)
  })
})

describe('canChime (throttle)', () => {
  it('allows the first chime, then at most one per 10 seconds', () => {
    expect(canChime(null, 0)).toBe(true)
    expect(canChime(1_000, 1_000 + CHIME_GAP_MS - 1)).toBe(false)
    expect(canChime(1_000, 1_000 + CHIME_GAP_MS)).toBe(true)
  })
})

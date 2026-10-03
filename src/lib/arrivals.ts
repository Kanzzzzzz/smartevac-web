// When something new deserves a toast (and maybe a chime). Pure, no imports:
// the tests load it directly. See DESIGN.md, "Arrival alerts".

/**
 * Why the live provider asked for a refresh. `change` is a Realtime event;
 * `poll` is the 10-second fallback while Realtime is down (it stands in for
 * the channel, so it announces too); `catch-up` is the read after
 * (re)connecting, which may bring back things that happened while nobody was
 * listening, so it never announces.
 */
export type LiveReason = 'change' | 'poll' | 'catch-up'

/** A load: a live one, the first one, or one the admin started (Reload, after their own action). */
export type LoadReason = LiveReason | 'initial' | 'manual'

export function announces(reason: LoadReason): boolean {
  return reason === 'change' || reason === 'poll'
}

/**
 * Two triggers folded into one refresh: a catch-up silences the batch (it
 * cannot tell new from missed), otherwise a Realtime change beats a poll.
 */
export function mergeReasons(a: LiveReason | null, b: LiveReason): LiveReason {
  if (a === 'catch-up' || b === 'catch-up') return 'catch-up'
  if (a === 'change' || b === 'change') return 'change'
  return 'poll'
}

/**
 * Items in `next` that were not in the last list, when this load may
 * announce. With no previous list (the first load) nothing is new: it only
 * sets the baseline. `isOwn` drops what the signed-in admin did themselves.
 */
export function newArrivals<T>(
  known: ReadonlySet<string> | null,
  next: readonly T[],
  idOf: (item: T) => string,
  reason: LoadReason,
  isOwn: (item: T) => boolean = () => false,
): T[] {
  if (known === null || !announces(reason)) return []
  return next.filter((item) => !known.has(idOf(item)) && !isOwn(item))
}

/**
 * How many of the newest active fire markers to look at after a count: the
 * increase, when the count went up on a live event and a previous count is
 * known. Zero otherwise (first count, catch-up, Reload, or no increase).
 */
export function fireMarkersToInspect(previous: number | null, next: number, reason: LoadReason): number {
  if (previous === null || !announces(reason)) return 0
  return Math.max(0, next - previous)
}

/** At most one chime per this long, the sample chime included. */
export const CHIME_GAP_MS = 10_000

export function canChime(lastAt: number | null, now: number, gapMs = CHIME_GAP_MS): boolean {
  return lastAt === null || now - lastAt >= gapMs
}

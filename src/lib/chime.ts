import { canChime } from './arrivals'

// Arrival chime: two short sine notes made with WebAudio, so nothing is
// fetched. Whether it plays is the soundAlerts preference (off by default,
// see preferences.ts). At most one chime per CHIME_GAP_MS (arrivals.ts), the
// sample chime included.

let context: AudioContext | null = null
let lastChimeAt: number | null = null

function audio(): AudioContext | null {
  if (!context && typeof window.AudioContext === 'function') context = new window.AudioContext()
  return context
}

/**
 * Browsers start audio suspended until the user interacts with the page.
 * Called from a click or key press (the toggle, or the first interaction
 * after a reload with sound already on), it lets later chimes play.
 */
export function unlockAudio(): void {
  const ctx = audio()
  if (ctx?.state === 'suspended') void ctx.resume()
}

/** Plays the chime unless one played in the last 10 seconds. Returns whether it played. */
export function playChime(now = Date.now()): boolean {
  if (!canChime(lastChimeAt, now)) return false
  const ctx = audio()
  if (!ctx) return false
  if (ctx.state === 'suspended') void ctx.resume()
  lastChimeAt = now
  const t = ctx.currentTime
  for (const [frequency, start] of [
    [660, 0],
    [880, 0.18],
  ]) {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.value = frequency
    gain.gain.setValueAtTime(0.0001, t + start)
    gain.gain.exponentialRampToValueAtTime(0.25, t + start + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + start + 0.35)
    osc.connect(gain).connect(ctx.destination)
    osc.start(t + start)
    osc.stop(t + start + 0.4)
  }
  return true
}

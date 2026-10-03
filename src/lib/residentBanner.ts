// The residents' home banner for an active-disaster state, for the Alerts
// page's preview. No imports, so the test can load it without the client.

type ResidentLevel = 'normal' | 'advisory' | 'warning' | 'evacuate'

export interface ResidentBanner {
  /** "Typhoon warning", "Fire evacuation", or "No active alert". */
  headline: string
  /** The message, or the level's short advice. */
  detail: string
  /** Home offers "Request help" only for an earthquake or typhoon above Normal. */
  allowsHelpRequest: boolean
}

const RESIDENT_ADVICE: Record<ResidentLevel, string> = {
  normal: 'No active warning',
  advisory: 'Stay informed',
  warning: 'Get ready to leave',
  evacuate: 'Go to your evacuation center',
}
const RESIDENT_LEVEL_WORD: Record<ResidentLevel, string> = {
  normal: 'normal',
  advisory: 'advisory',
  warning: 'warning',
  evacuate: 'evacuation',
}

/**
 * What a resident's home banner shows for a state, once the phone has synced.
 * Mirrors the mobile app's alertFromDisaster (smartevac-mobile
 * lib/data/content/alert_status.dart): keep the two in step.
 */
export function residentBanner(hazard: string, level: string, message: string | null): ResidentBanner {
  const lvl: ResidentLevel = level in RESIDENT_ADVICE ? (level as ResidentLevel) : 'normal'
  const effective: ResidentLevel = hazard === 'none' ? 'normal' : lvl
  const quiet = hazard === 'none' || lvl === 'normal'
  const text = message?.trim()
  return {
    headline: quiet ? 'No active alert' : `${hazard.charAt(0).toUpperCase()}${hazard.slice(1)} ${RESIDENT_LEVEL_WORD[lvl]}`,
    detail: text || RESIDENT_ADVICE[effective],
    allowsHelpRequest: effective !== 'normal' && (hazard === 'earthquake' || hazard === 'typhoon'),
  }
}

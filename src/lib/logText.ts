// Audit entries as plain text: Recent activity, the Report page and its CSV.
import { statusStyle } from './centerStatus'
import { hazardLabel, levelStyle } from './disaster'
import { helpStatusStyle } from './helpRequests'
import type { LogValueKind } from './logActions'
import { roadStatusStyle } from './roadStatus'
import { shelterLabel } from './shelter'

/** One line for a change, in words: "Open → Blocked", "26 → 30 people". Null when there is nothing short to say. */
export function changeText(kind: LogValueKind | undefined, oldValue: string | null, newValue: string | null): string | null {
  const pair = (f: (v: string) => string) => (oldValue && newValue ? `${f(oldValue)} → ${f(newValue)}` : newValue ? f(newValue) : null)
  switch (kind) {
    case 'road-status':
      return pair((v) => roadStatusStyle(v).label)
    case 'center-status':
      return pair((v) => statusStyle(v).label)
    case 'help-status':
      return pair((v) => helpStatusStyle(v).label)
    case 'count':
      return oldValue !== null && newValue !== null ? `${oldValue} → ${newValue} people` : null
    case 'shelter':
      return pair((v) => (v === 'shelter' ? shelterLabel(true) : v === 'not_shelter' ? shelterLabel(false) : v))
    case 'disaster':
      return pair((v) => {
        const [hazard, level] = v.split('/')
        return hazard && level ? `${hazard === 'none' ? 'None' : hazardLabel(hazard)}, ${levelStyle(level).label}` : v
      })
    case 'push-title':
      return newValue ? `“${newValue}”` : null
    default:
      return null
  }
}

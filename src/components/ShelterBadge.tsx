import { House } from 'lucide-react'
import { shelterLabel } from '../lib/shelter'

/** "Shelter" or "Not a designated shelter". The two differ in wording and border, not just color. */
export function ShelterBadge({ isShelter }: { isShelter: boolean }) {
  return (
    <span
      className={`inline-flex h-6 items-center gap-1 rounded-control border px-2 text-xs font-medium ${
        isShelter ? 'border-line-strong bg-surface text-ink' : 'border-dashed border-line-strong bg-canvas text-ink-muted'
      }`}
    >
      <House aria-hidden="true" className="h-4 w-4" strokeWidth={2} />
      {shelterLabel(isShelter)}
    </span>
  )
}

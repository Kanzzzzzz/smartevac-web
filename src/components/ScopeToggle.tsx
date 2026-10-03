import type { ReactNode } from 'react'

/**
 * The "Show N … outside Poblacion scope" checkbox. Out-of-scope items are
 * hidden by default, never dropped: this reveals them. Used by Roads, Centers
 * and the Overview map so all three behave and read the same.
 */
export function ScopeToggle({
  checked,
  onChange,
  children,
  className = '',
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  /** The label, e.g. "Show 6 centers outside Poblacion scope". */
  children: ReactNode
  className?: string
}) {
  return (
    <label className={`flex w-fit cursor-pointer items-center gap-2 text-sm text-ink ${className}`}>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-4 w-4 accent-ink"
      />
      {children}
    </label>
  )
}

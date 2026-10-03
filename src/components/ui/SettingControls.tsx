import { useId, type ReactNode } from 'react'

/**
 * One setting: its name and what it does on the left, the control on the
 * right. Stacks on narrow widths (and at the largest text size).
 */
export function SettingRow({ label, labelId, description, children }: { label: ReactNode; labelId?: string; description?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 py-4 first:pt-0 last:pb-0">
      <div className="min-w-0 flex-1 basis-64">
        <p id={labelId} className="text-base font-semibold text-ink">
          {label}
        </p>
        {description && <div className="mt-1 text-sm text-ink-muted">{description}</div>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  )
}

/** An on/off switch: role="switch", the state in words beside the knob (never color alone). */
export function Switch({ checked, onChange, labelledBy, disabled = false }: { checked: boolean; onChange: (next: boolean) => void; labelledBy: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelledBy}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="inline-flex h-10 items-center gap-3 rounded-control border border-line-strong bg-surface pl-2 pr-3 text-sm font-semibold text-ink hover:bg-sunken disabled:opacity-50"
    >
      <span aria-hidden="true" className={`relative h-6 w-10 rounded-full border ${checked ? 'border-ink bg-ink' : 'border-line-strong bg-sunken'}`}>
        <span className={`absolute top-1 h-4 w-4 rounded-full ${checked ? 'right-1 bg-surface' : 'left-1 bg-ink-muted'}`} />
      </span>
      {checked ? 'On' : 'Off'}
    </button>
  )
}

/**
 * A radio group drawn as buttons. Real radio inputs, so arrow keys move the
 * choice and the group is one Tab stop.
 */
export function RadioChoice<T extends string>({
  legend,
  value,
  options,
  onChange,
  description,
}: {
  legend: string
  value: T
  options: readonly { value: T; label: string; hint?: string }[]
  onChange: (next: T) => void
  description?: ReactNode
}) {
  const name = useId()
  return (
    <fieldset className="py-4 first:pt-0 last:pb-0">
      <legend className="text-base font-semibold text-ink">{legend}</legend>
      {description && <div className="mt-1 text-sm text-ink-muted">{description}</div>}
      <div className="mt-3 flex flex-wrap gap-2">
        {options.map((o) => (
          <label
            key={o.value}
            className={`flex min-h-10 cursor-pointer flex-col justify-center rounded-control border px-4 py-2 text-sm font-semibold text-ink has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent ${
              value === o.value ? 'border-ink bg-sunken ring-1 ring-ink' : 'border-line-strong bg-surface hover:bg-sunken'
            }`}
          >
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="sr-only" />
            {o.label}
            {o.hint && <span className="text-xs font-normal text-ink-muted">{o.hint}</span>}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

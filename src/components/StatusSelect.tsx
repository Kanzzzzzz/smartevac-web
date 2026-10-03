/** A labelled status picker. The options decide which vocabulary (road or center) it offers. */
export function StatusSelect<T extends string>({
  id,
  label,
  status,
  options,
  disabled,
  onChange,
}: {
  id: string
  /** Accessible name, e.g. "Change status for Saint Julian Academy". */
  label: string
  status: string
  options: readonly { value: T; label: string }[]
  disabled: boolean
  onChange: (next: T) => void
}) {
  return (
    <>
      <label className="sr-only" htmlFor={id}>
        {label}
      </label>
      <select
        id={id}
        value={status}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value as T)}
        className="h-8 rounded-control border border-line-strong bg-surface px-2 text-sm text-ink hover:bg-sunken disabled:cursor-wait disabled:opacity-50"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </>
  )
}

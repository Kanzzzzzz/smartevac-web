import type { ReactNode } from 'react'

/**
 * One labelled number. `lg` is the figure size for summaries; `sm` sits in a
 * toolbar. Render inside a <dl>.
 */
export function Stat({
  label,
  value,
  detail,
  size = 'lg',
  visual,
}: {
  label: ReactNode
  value: number | string
  /** e.g. "of 500 people". */
  detail?: ReactNode
  size?: 'sm' | 'lg'
  /** A DataBar or Ring that repeats the value graphically. */
  visual?: ReactNode
}) {
  const shown = typeof value === 'number' ? value.toLocaleString() : value
  if (size === 'sm') {
    return (
      <div className="flex items-baseline gap-2">
        <dt className="text-sm text-ink-muted">{label}</dt>
        <dd className="text-lg font-bold tabular-nums text-ink">
          {shown}
          {detail && <span className="ml-1 text-sm font-normal text-ink-muted">{detail}</span>}
        </dd>
      </div>
    )
  }
  return (
    <div className="flex items-center gap-3">
      {visual}
      <div>
        <dt className="text-xs font-medium text-ink-muted">{label}</dt>
        <dd className="text-2xl font-bold tabular-nums text-ink">
          {shown}
          {detail && <span className="ml-1 text-sm font-normal text-ink-muted">{detail}</span>}
        </dd>
      </div>
    </div>
  )
}

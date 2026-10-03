import type { ReactNode } from 'react'
import { Skeleton } from './States'

export interface SummaryItem {
  key: string
  label: string
  /** null while loading. */
  value: number | null
  /** A status icon (shape + glyph) or a neutral icon. Never color alone. */
  icon?: ReactNode
}

/**
 * Tier 1 on a list page: one 64px strip of labelled counts, then an optional
 * trailing slot (a bar, a note). Its loading state is the same box with the
 * same items, so nothing moves when the numbers arrive.
 */
export function SummaryStrip({ label, items, children }: { label: string; items: SummaryItem[]; children?: ReactNode }) {
  return (
    <section aria-label={label} className="flex min-h-16 flex-wrap items-center gap-x-8 gap-y-2 rounded-panel border border-line bg-surface px-4 py-3">
      <dl className="flex flex-wrap items-center gap-x-8 gap-y-2">
        {items.map((item) => (
          <div key={item.key} className="flex items-center gap-2">
            <dt className="flex items-center gap-2 text-sm text-ink-muted">
              {item.icon}
              {item.label}
            </dt>
            <dd className="text-lg font-bold tabular-nums text-ink">
              {item.value === null ? (
                <>
                  <span className="sr-only">Loading</span>
                  <Skeleton className="h-5 w-8" />
                </>
              ) : (
                item.value.toLocaleString()
              )}
            </dd>
          </div>
        ))}
      </dl>
      {children && <div className="ml-auto flex min-w-48 flex-1 items-center justify-end gap-3">{children}</div>}
    </section>
  )
}

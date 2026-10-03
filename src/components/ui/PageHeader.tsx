import type { ReactNode } from 'react'

const WIDTHS = {
  /** Forms and Alerts. */
  narrow: 'max-w-page-narrow',
  /** Card lists (Centers). */
  medium: 'max-w-page-medium',
  /** Tables and boards (Help, Roads, Log). */
  wide: 'max-w-page-wide',
} as const

/**
 * A non-map page: the scroll container and a content column whose width
 * suits the data, with the same 24px gutters and 24px gap between tiers on
 * every page. Sticky bars inside stick to this container. It is `relative`
 * so absolutely positioned descendants (the `sr-only` labels and radios)
 * belong to it and scroll with it: otherwise they hang below the document and
 * focusing one scrolls the whole shell, top bar included, out of view.
 */
export function Page({ width, children }: { width: keyof typeof WIDTHS; children: ReactNode }) {
  return (
    <div data-print="flow" className="relative min-h-0 flex-1 overflow-y-auto">
      <div className={`mx-auto flex w-full ${WIDTHS[width]} flex-col gap-6 px-6 pb-12 pt-6 print:max-w-none print:p-0`}>{children}</div>
    </div>
  )
}

/**
 * A page's title, one line on what it is for, and its actions: at most one
 * primary (ink) button, and Reload as a quiet one.
 */
export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex items-start justify-between gap-6">
      <div className="min-w-0 flex-1">
        <h1 className="text-xl font-bold text-ink">{title}</h1>
        {description && <p className="mt-1 text-sm text-ink-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </header>
  )
}

import type { ReactNode } from 'react'

export function FullPageMessage({
  title,
  busy = false,
  children,
}: {
  title: string
  busy?: boolean
  children?: ReactNode
}) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas p-4">
      <div
        className="w-full max-w-md rounded-panel border border-line bg-surface p-6 text-center"
        role={busy ? 'status' : undefined}
        aria-live={busy ? 'polite' : undefined}
      >
        {busy && <Spinner />}
        <h1 className="text-lg font-semibold text-ink">{title}</h1>
        {children && <div className="mt-3 space-y-4 text-ink-muted">{children}</div>}
      </div>
    </main>
  )
}

/** A ring that turns; holds still when reduced motion is on. */
export function Spinner({ className = 'mx-auto mb-3 h-6 w-6' }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`block shrink-0 animate-spin rounded-full border-2 border-line border-t-ink motion-reduce:animate-none ${className}`}
    />
  )
}

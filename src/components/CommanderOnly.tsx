import { ShieldCheck } from 'lucide-react'

/** Marks a control only commanders get (the database enforces it too). Icon and words, no color. */
export function CommanderOnly({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex h-6 items-center gap-1 rounded-control border border-line-strong px-2 text-xs font-semibold text-ink ${className}`}>
      <ShieldCheck aria-hidden="true" className="h-4 w-4" strokeWidth={2} />
      Commander only
    </span>
  )
}

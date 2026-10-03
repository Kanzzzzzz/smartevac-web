/** The Basalt shield: the app's mark, deliberately not a status color. */
export function BrandMark({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 32 32" className={`shrink-0 ${className}`}>
      <rect width="32" height="32" rx="7" className="fill-ink" />
      <path d="M16 6 7 11v6c0 5 4 8.5 9 9.5 5-1 9-4.5 9-9.5v-6z" className="fill-surface" />
      <path d="m11.5 16.5 3 3 6-6" fill="none" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className="stroke-ink" />
    </svg>
  )
}

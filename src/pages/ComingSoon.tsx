export function ComingSoon({ title }: { title: string }) {
  return (
    <div className="m-auto p-6 text-center">
      <h1 className="text-xl font-bold text-ink">{title}</h1>
      <p className="mt-1 text-ink-muted">Coming soon</p>
    </div>
  )
}

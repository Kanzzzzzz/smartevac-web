import { statusCss } from '../../theme/statusCss'

// Small SVG visualizers, no chart library. Each carries its value as text
// too, and the graphic has an accessible label, so nothing depends on
// reading the shape.

function ratio(value: number, max: number): number {
  if (max <= 0) return value > 0 ? 1 : 0
  return Math.min(1, Math.max(0, value / max))
}

/**
 * A horizontal bar for "value of max", e.g. a shelter's occupancy. The track
 * is Sunken, the fill Basalt: a quantity, not a status.
 */
export function DataBar({
  value,
  max,
  label,
  unit = '',
  showText = true,
  className = 'w-full max-w-xs',
}: {
  value: number
  max: number
  /** Accessible name, e.g. "Occupancy of Janiuay Plaza Dome". */
  label: string
  unit?: string
  showText?: boolean
  className?: string
}) {
  const r = ratio(value, max)
  const percent = Math.round(r * 100)
  const spoken = `${label}: ${value.toLocaleString()} of ${max.toLocaleString()}${unit ? ` ${unit}` : ''} (${percent}%)`
  return (
    <div className={className}>
      {showText && (
        <p className="text-sm text-ink-muted" aria-hidden="true">
          <span className="text-2xl font-bold tabular-nums text-ink">{value.toLocaleString()}</span>
          <span className="tabular-nums"> / {max.toLocaleString()}</span>
          {unit && ` ${unit}`}
        </p>
      )}
      <svg role="img" aria-label={spoken} viewBox="0 0 100 8" preserveAspectRatio="none" className="mt-2 block h-2 w-full">
        <rect x="0" y="0" width="100" height="8" rx="4" className="fill-sunken" />
        {r > 0 && <rect x="0" y="0" width={Math.max(r * 100, 4)} height="8" rx="4" className="fill-ink" />}
      </svg>
    </div>
  )
}

/** A ring for a share of a whole, with the percentage inside it. */
export function Ring({
  value,
  max,
  label,
  size = 48,
}: {
  value: number
  max: number
  /** Accessible name, e.g. "Shelter capacity in use". */
  label: string
  size?: number
}) {
  const r = ratio(value, max)
  const percent = Math.round(r * 100)
  const stroke = 6
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  return (
    <svg
      role="img"
      aria-label={`${label}: ${percent}% (${value.toLocaleString()} of ${max.toLocaleString()})`}
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className="shrink-0"
    >
      <circle cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth={stroke} className="stroke-sunken" />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        strokeWidth={stroke}
        strokeLinecap={r > 0 ? 'round' : 'butt'}
        strokeDasharray={`${r * circumference} ${circumference}`}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        className="stroke-ink"
      />
      <text
        x="50%"
        y="50%"
        dominantBaseline="central"
        textAnchor="middle"
        className="fill-ink text-xs font-bold"
        style={{ fontVariantNumeric: 'tabular-nums' }}
        aria-hidden="true"
      >
        {percent}%
      </text>
    </svg>
  )
}

/**
 * Parts of one whole side by side, e.g. closures by kind. Each part is drawn
 * in its status color with a gap between parts, and always comes with the
 * caller's labelled rows (icon, word, number) in the same order: the bar
 * shows proportion, never meaning by color alone.
 */
export function SegmentedBar({
  parts,
  label,
}: {
  parts: { key: string; label: string; value: number; color: string }[]
  /** Accessible name, e.g. "Road closures". */
  label: string
}) {
  const total = parts.reduce((sum, p) => sum + p.value, 0)
  const spoken = `${label}: ${total === 0 ? 'none' : parts.map((p) => `${p.value.toLocaleString()} ${p.label.toLowerCase()}`).join(', ')}`
  const gap = 1
  const shown = parts.filter((p) => p.value > 0)
  const width = 100 - gap * Math.max(0, shown.length - 1)
  const rects = shown.map((p, i) => {
    const before = shown.slice(0, i).reduce((sum, q) => sum + (q.value / total) * width + gap, 0)
    return { ...p, x: before, w: (p.value / total) * width }
  })
  return (
    <svg role="img" aria-label={spoken} viewBox="0 0 100 8" preserveAspectRatio="none" className="block h-3 w-full">
      <rect x="0" y="0" width="100" height="8" rx="2" className="fill-sunken" />
      {rects.map((p) => (
        <rect key={p.key} x={p.x} y="0" width={p.w} height="8" rx="2" style={{ fill: statusCss(p.color) }} />
      ))}
    </svg>
  )
}

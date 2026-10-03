import type { StatusStyle } from '../lib/statusIcon'
import { statusCss } from '../theme/statusCss'
import { StatusIcon } from './StatusIcon'

/** Icon + label pill for a status. Never the only way a status is shown: pair with context, not color alone. */
export function StatusBadge({ style }: { style: StatusStyle }) {
  return (
    <span
      className="inline-flex h-6 items-center gap-2 whitespace-nowrap rounded-full pl-1 pr-3 text-sm font-semibold"
      style={{ backgroundColor: statusCss(style.color, 0.1), color: statusCss(style.color) }}
    >
      <StatusIcon style={style} size={18} />
      {style.label}
    </span>
  )
}

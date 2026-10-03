import { ageLabel } from '../../lib/helpRequests'
import { useNow } from '../../lib/useNow'
import { useTimeFormat } from '../../lib/useTimeFormat'

/**
 * A moment, as the Time display preference says: "4 min ago" with the exact
 * time on hover, or the exact time only. The <time> element always carries
 * the ISO value.
 */
export function RelativeTime({ iso, prefix = '', className = '' }: { iso: string; prefix?: string; className?: string }) {
  const now = useNow()
  const fmt = useTimeFormat()
  return (
    <time dateTime={iso} title={fmt.full(iso)} className={className}>
      {prefix}
      {fmt.display === 'relative' ? ageLabel(iso, now) : fmt.exact(iso, now)}
    </time>
  )
}

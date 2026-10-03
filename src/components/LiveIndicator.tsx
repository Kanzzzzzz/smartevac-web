import { RefreshCw, Wifi } from 'lucide-react'
import { useLive } from '../lib/liveContext'

/** Header status: whether changes from other admins arrive on their own. Icon and text, never color alone. */
export function LiveIndicator() {
  const { connected } = useLive()
  return (
    <span
      role="status"
      title={
        connected
          ? 'Changes from other admins appear as they happen.'
          : 'The live connection dropped. Checking for changes every 10 seconds until it is back.'
      }
      className="inline-flex items-center gap-2 text-sm font-semibold text-ink"
    >
      {connected ? (
        <Wifi aria-hidden="true" className="h-4 w-4 text-status-open" strokeWidth={2.25} />
      ) : (
        <RefreshCw aria-hidden="true" className="h-4 w-4 text-status-full" strokeWidth={2.25} />
      )}
      {connected ? 'Live' : 'Reconnecting…'}
    </span>
  )
}

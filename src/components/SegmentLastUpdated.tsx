import type { SegmentRow } from '../lib/segments'
import { RelativeTime } from './ui/RelativeTime'

/**
 * "Last updated" for a segment: when, plus the admin who set the current
 * status. An open segment has no segment_status row (set_segment_status
 * deletes it on reopen), so there is nothing to attribute; the audit log
 * still records who reopened it.
 */
export function SegmentLastUpdated({ segment }: { segment: SegmentRow }) {
  if (!segment.updated_at) {
    return <p className="text-sm text-ink-muted">No active change on record</p>
  }
  return (
    <>
      <p className="text-sm text-ink">
        <RelativeTime iso={segment.updated_at} />
      </p>
      <p className="text-xs text-ink-muted">
        {segment.updatedByName ? `by ${segment.updatedByName}` : 'by an unknown admin'}
      </p>
    </>
  )
}

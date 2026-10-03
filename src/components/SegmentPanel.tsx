import { X } from 'lucide-react'
import { roadStatusStyle, type RoadStatus } from '../lib/roadStatus'
import { describeSegment, segmentLengthText, segmentName, type SegmentRow } from '../lib/segments'
import type { SegmentTarget } from '../lib/useSegmentStatusChange'
import { SegmentLastUpdated } from './SegmentLastUpdated'
import { SegmentStatusSelect } from './SegmentStatusSelect'
import { StatusBadge } from './StatusBadge'

/** The segment picked on the map. Acts on this one segment_id only. */
export function SegmentPanel({
  segment,
  busy,
  anyBusy,
  onChangeStatus,
  onClose,
}: {
  segment: SegmentRow
  busy: boolean
  anyBusy: boolean
  onChangeStatus: (target: SegmentTarget, current: string, next: RoadStatus) => void
  onClose: () => void
}) {
  const target: SegmentTarget = { segment_id: segment.segment_id, label: describeSegment(segment) }
  const unnamed = segment.road_name === null
  const length = segmentLengthText(segment)
  return (
    <section
      aria-label="Selected road segment"
      aria-busy={busy}
      className="w-full rounded-panel border border-line bg-surface p-4 shadow-raised"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-ink-muted">Selected segment</p>
          <h2 className="text-lg font-semibold text-ink">{segmentName(segment)}</h2>
          {length && <p className="text-sm tabular-nums text-ink-muted">{length}</p>}
          {segment.way_id && <p className="font-mono text-xs text-ink-muted">OSM {segment.way_id}</p>}
          {unnamed && <p className="mt-1 text-xs text-ink-muted">This road has no name in OpenStreetMap.</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close selected segment"
          className="-mr-1 -mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-control text-ink-muted hover:bg-sunken hover:text-ink"
        >
          <X aria-hidden="true" className="h-4 w-4" />
        </button>
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-xs font-medium text-ink-muted">Status</dt>
          <dd className="mt-1">
            <StatusBadge style={roadStatusStyle(segment.status)} />
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-ink-muted">Last updated</dt>
          <dd className="mt-1">
            <SegmentLastUpdated segment={segment} />
          </dd>
        </div>
      </dl>

      <div className="mt-4 flex items-center gap-3 border-t border-line pt-3">
        <SegmentStatusSelect
          id="selected-segment-status"
          label={`Change status for ${target.label}`}
          status={segment.status}
          disabled={anyBusy}
          onChange={(next) => onChangeStatus(target, segment.status, next)}
        />
        <p className="text-xs text-ink-muted" aria-live="polite">
          {busy ? 'Saving…' : 'Applies to this segment only.'}
        </p>
      </div>
    </section>
  )
}

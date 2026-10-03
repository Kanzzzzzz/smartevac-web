import { needsConfirmation, roadStatusStyle, type RoadStatus } from './roadStatus'
import { setSegmentStatus } from './segments'
import { useAdminAction } from './useAdminAction'

/** The one segment a change applies to, and how to name it to a person. */
export interface SegmentTarget {
  segment_id: string
  label: string
}

/**
 * Segment status changes, shared by the Roads list and the Overview map, on
 * top of the common useAdminAction flow: confirm anything but "open", then
 * call set_segment_status for exactly one segment_id.
 */
export function useSegmentStatusChange(refresh: () => Promise<void>) {
  const action = useAdminAction(refresh)

  function request(target: SegmentTarget, current: string, next: RoadStatus) {
    if (next === current) return
    const label = roadStatusStyle(next).label
    action.request({
      key: target.segment_id,
      label: target.label,
      confirm: needsConfirmation(next)
        ? {
            title: `Set ${target.label} to ${label}?`,
            description:
              'Only this segment changes, not the rest of the road. Every admin and any resident route being planned will see it immediately.',
            confirmLabel: 'Change status',
          }
        : undefined,
      run: async () => {
        await setSegmentStatus(target.segment_id, next)
        return `${target.label} set to ${label}.`
      },
    })
  }

  return {
    request,
    busySegmentId: action.busyKey,
    feedback: action.feedback,
    dismissFeedback: action.dismissFeedback,
    confirmDialog: action.confirmDialog,
  }
}

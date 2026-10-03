import { useRef } from 'react'
import { NotifyPhonesOption, type PushDraft } from '../components/PushFields'
import { clearIncidentMarker, incidentLabel, type IncidentMarker } from './incidents'
import { FIRE_PUSH, pushOutcome } from './push'
import { useAdminAction } from './useAdminAction'
import { usePreference } from './usePreference'

/**
 * Clear and Notify for an active fire marker, shared by the Alerts tab and
 * the Overview's attention drawer, on top of the common useAdminAction flow.
 */
export function useFireMarkerActions(refresh: () => Promise<void>) {
  const action = useAdminAction(refresh)
  const pushDraft = useRef<PushDraft>({ notify: true, ...FIRE_PUSH })
  const [clock] = usePreference('clock')

  // Commanders only (request_push enforces it). The text never includes the
  // marker's coordinates; the app's map shows where.
  function notify(marker: IncidentMarker) {
    const initial: PushDraft = { notify: true, ...FIRE_PUSH }
    pushDraft.current = initial
    action.request({
      key: `incident-push:${marker.marker_id}`,
      label: 'the notification',
      confirm: {
        title: 'Notify phones about this fire?',
        description: (
          <>
            <p>{incidentLabel(marker, clock)}. Every phone with alerts on gets this notification.</p>
            <NotifyPhonesOption idPrefix="fire-push" initial={initial} withCheckbox={false} onChange={(d) => (pushDraft.current = d)} />
          </>
        ),
        confirmLabel: 'Send notification',
        pendingLabel: 'Sending…',
      },
      run: async () => {
        return pushOutcome(pushDraft.current, false)
      },
    })
  }

  function clear(marker: IncidentMarker) {
    const label = incidentLabel(marker, clock)
    action.request({
      key: `incident:${marker.marker_id}`,
      label: 'the fire marker',
      // Clearing goes back to normal, so it applies without asking (like reopening a road).
      run: async () => {
        const r = await clearIncidentMarker(marker.marker_id)
        return r.changed
          ? `Cleared: ${label}. Recorded in the audit log.`
          : `That marker (${label}) was already cleared. Nothing changed.`
      },
    })
  }

  return {
    clear,
    notify,
    busyKey: action.busyKey,
    feedback: action.feedback,
    dismissFeedback: action.dismissFeedback,
    confirmDialog: action.confirmDialog,
  }
}

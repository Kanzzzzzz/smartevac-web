import { helpActionsFor, helpStatusStyle, setHelpRequestStatus, type HelpRequest, type HelpStatus } from './helpRequests'
import { useAdminAction } from './useAdminAction'

/**
 * Help request status changes, shared by the Help tab and the Overview map's
 * popup, on top of the common useAdminAction flow: confirm the ones that close
 * a request, call set_help_request_status, report, then let the caller refresh.
 */
export function useHelpRequestAction(refresh: () => Promise<void>) {
  const action = useAdminAction(refresh)

  function request(target: Pick<HelpRequest, 'request_id' | 'status'>, next: HelpStatus) {
    if (next === target.status) return
    const confirm = helpActionsFor(target.status).find((a) => a.status === next)?.confirm
    action.request({
      key: `help:${target.request_id}`,
      label: 'the help request',
      confirm,
      run: async () => {
        const r = await setHelpRequestStatus(target.request_id, next)
        const label = helpStatusStyle(r.status).label
        return r.changed ? `Help request set to ${label}.` : `Help request was already ${label}.`
      },
    })
  }

  return {
    request,
    busyKey: action.busyKey,
    feedback: action.feedback,
    dismissFeedback: action.dismissFeedback,
    confirmDialog: action.confirmDialog,
  }
}

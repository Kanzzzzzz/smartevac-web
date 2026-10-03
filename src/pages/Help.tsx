import { useMemo } from 'react'
import { ChevronRight, Clock, LifeBuoy, RefreshCw } from 'lucide-react'
import { FeedbackBanner } from '../components/FeedbackBanner'
import { StatusBadge } from '../components/StatusBadge'
import { StatusIcon } from '../components/StatusIcon'
import { Button } from '../components/ui/Button'
import { Page, PageHeader } from '../components/ui/PageHeader'
import { RelativeTime } from '../components/ui/RelativeTime'
import { EmptyState, ErrorState, RetryBanner, Skeleton } from '../components/ui/States'
import { SummaryStrip } from '../components/ui/SummaryStrip'
import { SegmentedBar } from '../components/ui/Visualizers'
import {
  accuracyLabel,
  ageLabel,
  HELP_STATUS_STYLES,
  HELP_STATUSES,
  helpActionsFor,
  helpStatusStyle,
  helpTagLabel,
  isOpenHelp,
  OPEN_HELP_STATUSES,
  type HelpRequest,
  type HelpStatus,
} from '../lib/helpRequests'
import { useHelpRequestAction } from '../lib/useHelpRequestAction'
import { useHelpRequests } from '../lib/helpRequestsContext'
import { useNow } from '../lib/useNow'
import { useTimeFormat } from '../lib/useTimeFormat'

/** A closed request row's height, for content-visibility (see index.css). */
const CLOSED_ROW_PX = 72

function byWaitingLongest(a: HelpRequest, b: HelpRequest) {
  return new Date(a.receivedAt).getTime() - new Date(b.receivedAt).getTime()
}

/** "Waiting 12 min", from the same clock as every other relative time. */
function waitingLabel(iso: string, now: Date): string {
  const age = ageLabel(iso, now)
  return age === 'just now' ? 'Waiting under a minute' : `Waiting ${age.replace(/ ago$/, '')}`
}

/**
 * Residents' help requests as a triage board: one column per open status,
 * longest-waiting first, then the closed ones folded away below. The list is
 * read by the dashboard's shared poller (also behind the rail's count and the
 * Overview map layer). Status changes go through the shared admin-action
 * flow; closing a request asks first.
 */
export function HelpPage() {
  const { requests, error, loading, refresh } = useHelpRequests()
  const action = useHelpRequestAction(refresh)
  // Ages tick without a reload.
  const now = useNow()

  const board = useMemo(() => {
    const all = requests ?? []
    const columns = Object.fromEntries(
      OPEN_HELP_STATUSES.map((s) => [s, all.filter((r) => r.status === s).sort(byWaitingLongest)]),
    ) as Record<HelpStatus, HelpRequest[]>
    const counts = Object.fromEntries(HELP_STATUSES.map((s) => [s, all.filter((r) => r.status === s).length])) as Record<HelpStatus, number>
    const closed = all.filter((r) => !isOpenHelp(r.status))
    const open = all.length - closed.length
    // The single most urgent request: the one waiting longest that nobody has picked up yet.
    const first = columns.new[0] ?? null
    return { columns, counts, closed, open, first }
  }, [requests])

  const loaded = requests !== null

  return (
    <Page width="wide">
      <PageHeader
        title="Help requests"
        description="Residents asking for help from the app. Open requests first, longest waiting at the top; the board updates live."
        actions={
          <Button variant="quiet" icon={RefreshCw} onClick={() => void refresh()} pending={loading} pendingLabel="Reloading…">
            Reload
          </Button>
        }
      />

      {/* Tier 1: how much is waiting, and on whom. */}
      <SummaryStrip
        label="Help requests by status"
        items={HELP_STATUSES.map((s) => ({
          key: s,
          label: HELP_STATUS_STYLES[s].label,
          value: loaded ? board.counts[s] : null,
          icon: <StatusIcon style={HELP_STATUS_STYLES[s]} size={18} />,
        }))}
      >
        <div className="w-48">
          <SegmentedBar
            label="Open help requests by status"
            parts={OPEN_HELP_STATUSES.map((s) => ({
              key: s,
              label: HELP_STATUS_STYLES[s].label,
              value: loaded ? board.counts[s] : 0,
              color: HELP_STATUS_STYLES[s].color,
            }))}
          />
        </div>
      </SummaryStrip>

      {action.feedback && <FeedbackBanner feedback={action.feedback} onDismiss={action.dismissFeedback} />}
      {error &&
        (requests === null ? (
          <ErrorState title="Couldn't load the help requests" detail={error} onRetry={() => void refresh()} retrying={loading} />
        ) : (
          <RetryBanner message={`Couldn’t refresh: ${error}. Showing the last list that loaded.`} onRetry={() => void refresh()} retrying={loading} />
        ))}

      {/* Tier 2: the board. */}
      {requests === null ? (
        !error && <BoardSkeleton />
      ) : board.open === 0 ? (
        <EmptyState
          icon={LifeBuoy}
          title="No open help requests"
          description="New requests from residents’ phones appear here live, and on the Overview map."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          {OPEN_HELP_STATUSES.map((status) => (
            <section key={status} aria-labelledby={`help-col-${status}`} className="flex min-w-0 flex-col gap-3">
              <h2 id={`help-col-${status}`} className="flex h-8 items-center gap-2 text-base font-semibold text-ink">
                <StatusIcon style={HELP_STATUS_STYLES[status]} size={20} />
                {HELP_STATUS_STYLES[status].label}
                <span className="font-normal tabular-nums text-ink-muted">({board.columns[status].length})</span>
              </h2>
              {board.columns[status].length === 0 ? (
                <p className="rounded-panel border border-dashed border-line-strong px-4 py-3 text-sm text-ink-muted">
                  {status === 'new' ? 'Nothing waiting to be acknowledged.' : `None ${status === 'responding' ? 'being responded to' : 'acknowledged and waiting'}.`}
                </p>
              ) : (
                <ul className="flex flex-col gap-3">
                  {board.columns[status].map((request, i) => (
                    <li key={request.request_id}>
                      <RequestCard
                        request={request}
                        now={now}
                        longest={i === 0}
                        primary={request === board.first}
                        busy={action.busyKey === `help:${request.request_id}`}
                        anyBusy={action.busyKey !== null}
                        onAction={action.request}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      )}

      {/* Tier 3: closed requests, folded away. */}
      {loaded && board.closed.length > 0 && (
        <details className="group rounded-panel border border-line bg-canvas">
          <summary className="flex h-12 cursor-pointer list-none items-center gap-2 rounded-panel px-4 text-sm font-semibold text-ink hover:bg-sunken">
            <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 transition-transform group-open:rotate-90" strokeWidth={2.25} />
            Closed requests
            <span className="font-normal tabular-nums text-ink-muted">({board.closed.length})</span>
          </summary>
          <ul className="divide-y divide-line border-t border-line">
            {board.closed.map((request) => (
              <li
                key={request.request_id}
                className="cv-auto flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3"
                style={{ containIntrinsicSize: `auto ${CLOSED_ROW_PX}px` }}
              >
                <StatusBadge style={helpStatusStyle(request.status)} />
                <span className="text-sm font-semibold text-ink">{helpTagLabel(request.tag)}</span>
                <span className={`min-w-0 flex-1 truncate text-sm ${request.note ? 'text-ink' : 'italic text-ink-muted'}`}>{request.note ?? 'No note.'}</span>
                <span className="text-xs text-ink-muted">
                  Received <RelativeTime iso={request.receivedAt} />
                  {request.statusAt && (
                    <>
                      {' · '}
                      {helpStatusStyle(request.status).label} {request.statusByName ? `by ${request.statusByName}` : 'by the resident'}
                    </>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
      {action.confirmDialog}
    </Page>
  )
}

function RequestCard({
  request,
  now,
  longest,
  primary,
  busy,
  anyBusy,
  onAction,
}: {
  request: HelpRequest
  now: Date
  /** First in its column: waiting longest. Emphasized by weight, not color. */
  longest: boolean
  /** The page's one primary action goes on the longest-waiting new request. */
  primary: boolean
  busy: boolean
  anyBusy: boolean
  onAction: ReturnType<typeof useHelpRequestAction>['request']
}) {
  const fmt = useTimeFormat()
  const actions = helpActionsFor(request.status)
  const where = `${request.latitude.toFixed(5)}, ${request.longitude.toFixed(5)}`
  return (
    <article
      aria-label={`Help request: ${helpTagLabel(request.tag)}, ${helpStatusStyle(request.status).label}, ${waitingLabel(request.receivedAt, now).toLowerCase()}${longest ? ', waiting longest' : ''}`}
      aria-busy={busy}
      className={`rounded-panel border bg-surface p-4 ${longest ? 'border-line-strong' : 'border-line'}`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex h-6 items-center rounded-control border border-line-strong px-2 text-sm font-semibold text-ink">
          {helpTagLabel(request.tag)}
        </span>
        {longest && <span className="text-xs font-semibold text-ink">Waiting longest</span>}
      </div>
      <p className={`mt-2 flex items-center gap-2 text-ink ${longest ? 'text-lg font-bold' : 'text-sm font-semibold'}`}>
        <Clock aria-hidden="true" className={longest ? 'h-5 w-5' : 'h-4 w-4'} strokeWidth={2.25} />
        <time dateTime={request.receivedAt} title={fmt.full(request.receivedAt)}>
          {waitingLabel(request.receivedAt, now)}
        </time>
      </p>

      <p className={`mt-2 text-base ${request.note ? 'whitespace-pre-line break-words text-ink' : 'italic text-ink-muted'}`}>{request.note ?? 'No note.'}</p>

      <dl className="mt-3 flex flex-col gap-1 text-sm">
        <div className="flex gap-2">
          <dt className="text-ink-muted">Contact</dt>
          <dd className="font-medium text-ink">{request.contact ?? 'none given'}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="text-ink-muted">Location</dt>
          <dd className="font-mono tabular-nums text-ink">{where}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="text-ink-muted">Position</dt>
          <dd className="text-ink">
            {request.manualLocation ? (
              <span className="font-semibold text-status-full">Picked by hand on the map (not a GPS fix)</span>
            ) : (
              `GPS fix, ${accuracyLabel(request.accuracyM)}`
            )}
          </dd>
        </div>
      </dl>

      {request.statusAt && (
        <p className="mt-2 text-xs text-ink-muted">
          {helpStatusStyle(request.status).label} {request.statusByName ? `by ${request.statusByName}` : 'by the resident'},{' '}
          <RelativeTime iso={request.statusAt} />
        </p>
      )}

      {actions.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
          {actions.map((a, i) => (
            <Button
              key={a.status}
              variant={primary && i === 0 ? 'primary' : 'secondary'}
              onClick={() => onAction(request, a.status)}
              disabled={anyBusy}
              pending={busy}
              pendingLabel="Saving…"
            >
              {a.label}
            </Button>
          ))}
        </div>
      )}
    </article>
  )
}

/** The board's shape while the first list loads: three columns of cards. */
function BoardSkeleton() {
  return (
    <div role="status" className="grid gap-4 lg:grid-cols-3">
      <span className="sr-only">Loading help requests…</span>
      {OPEN_HELP_STATUSES.map((s) => (
        <div key={s} aria-hidden="true" className="flex flex-col gap-3">
          <div className="flex h-8 items-center">
            <Skeleton className="h-5 w-40" />
          </div>
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ))}
    </div>
  )
}

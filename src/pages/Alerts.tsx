import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useAuth } from '../auth/authContext'
import { FeedbackBanner } from '../components/FeedbackBanner'
import { Flame, Info, RefreshCw } from 'lucide-react'
import { Button } from '../components/ui/Button'
import { CommanderOnly } from '../components/CommanderOnly'
import { Page, PageHeader } from '../components/ui/PageHeader'
import { Panel } from '../components/ui/Panel'
import { RelativeTime } from '../components/ui/RelativeTime'
import { ErrorState, RetryBanner, Skeleton, SkeletonRows } from '../components/ui/States'
import { NotifyPhonesOption, PushPreview, PushTextFields, type PushDraft } from '../components/PushFields'
import { StatusBadge } from '../components/StatusBadge'
import {
  HAZARD_ICON_PATHS,
  HAZARD_LABELS,
  HAZARDS,
  hazardLabel,
  isHazard,
  isLevel,
  LEVEL_MEANING,
  LEVEL_STYLES,
  LEVELS,
  levelStyle,
  loadDisasterState,
  MESSAGE_MAX,
  setActiveDisaster,
  type DisasterState,
  type Hazard,
  type Level,
} from '../lib/disaster'
import { incidentLabel, loadActiveIncidents, type IncidentMarker } from '../lib/incidents'
import { useFireMarkerActions } from '../lib/useFireMarkerActions'
import { useLiveRefresh } from '../lib/liveContext'
import { residentBanner } from '../lib/residentBanner'
import { disasterPushText, pushOutcome, pushTextProblem, type PushText } from '../lib/push'
import { useAdminAction } from '../lib/useAdminAction'
import { useTimeFormat } from '../lib/useTimeFormat'

/**
 * The municipality-wide active disaster. Commanders set it, and can also push
 * an alert to residents' phones; everyone else sees it.
 */
export function AlertsPage() {
  const { profile } = useAuth()
  const role = profile.status === 'ready' ? profile.profile.role : null
  const isCommander = role === 'commander'

  const [state, setState] = useState<DisasterState | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [reloadToken, setReloadToken] = useState(0)

  // The form: starts as the current state, reset whenever the state reloads.
  const [hazard, setHazard] = useState<Hazard>('none')
  const [level, setLevel] = useState<Level>('normal')
  const [message, setMessage] = useState('')

  function adopt(next: DisasterState) {
    setState(next)
    setHazard(isHazard(next.hazard) ? next.hazard : 'none')
    setLevel(isLevel(next.level) ? next.level : 'normal')
    setMessage(next.message ?? '')
  }

  useEffect(() => {
    let cancelled = false
    loadDisasterState()
      .then((next) => {
        if (cancelled) return
        adopt(next)
        setLoadError(null)
      })
      .catch((err: unknown) => {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : String(err))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [reloadToken])

  function reload() {
    setLoading(true)
    setReloadToken((n) => n + 1)
  }

  const action = useAdminAction(async () => {
    adopt(await loadDisasterState())
  })
  const notifyDraft = useRef<PushDraft>({ notify: false, title: '', body: '' })

  const trimmed = message.trim()
  const unchanged = state !== null && hazard === state.hazard && level === state.level && trimmed === (state.message ?? '')

  // Another admin's change replaces the shown state, but the form is only
  // reset to it when nothing has been typed or chosen: an edit in progress stays.
  const formUntouched = useRef(true)
  useEffect(() => {
    formUntouched.current = state === null || unchanged
  })
  useLiveRefresh(async () => {
    try {
      const next = await loadDisasterState()
      if (formUntouched.current) adopt(next)
      else setState(next)
      setLoadError(null)
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : String(err))
    }
  })
  const tooLong = trimmed.length > MESSAGE_MAX

  function chooseHazard(next: Hazard) {
    setHazard(next)
    if (next === 'none') setLevel('normal')
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (unchanged || tooLong) return
    const target = `${HAZARD_LABELS[hazard]} at ${LEVEL_STYLES[level].label}`
    // Fresh for each dialog: unchecked, prefilled from what is being set.
    const initialDraft: PushDraft = { notify: false, ...disasterPushText(hazard, level, trimmed || null) }
    notifyDraft.current = initialDraft
    action.request({
      key: 'disaster',
      label: 'the active disaster',
      // Only a change back to None applies without asking.
      confirm:
        hazard === 'none'
          ? undefined
          : {
              title: `Set the active disaster to ${target}?`,
              description: (
                <>
                  <p>This is recorded in the audit log and becomes the state residents&rsquo; phones apply the next time they sync.</p>
                  <NotifyPhonesOption idPrefix="disaster-push" initial={initialDraft} withCheckbox onChange={(d) => (notifyDraft.current = d)} />
                </>
              ),
              confirmLabel: 'Set active disaster',
              pendingLabel: 'Setting…',
            },
      run: async () => {
        const messageOnly = state !== null && hazard === state.hazard && level === state.level
        const push = hazard === 'none' ? null : notifyDraft.current
        const r = await setActiveDisaster(hazard, level, trimmed || null)
        // Saved. The push is a separate step and never undoes the save.
        if (push?.notify) return pushOutcome(push, true)
        if (!r.changed) return `The active disaster was already ${target} with that message. Nothing changed.`
        if (messageOnly) {
          return trimmed
            ? `Message updated. The active disaster is still ${target}.`
            : `Message removed. The active disaster is still ${target}.`
        }
        return hazard === 'none'
          ? 'Active disaster cleared: no hazard, level Normal. Recorded in the audit log.'
          : `Active disaster set to ${target}. Recorded in the audit log; phones apply it the next time they sync.`
      },
    })
  }

  return (
    <Page width="wide">
      <PageHeader
        title="Alerts"
        description="The hazard and alert level for the whole municipality, active fires, and notifications to residents’ phones."
        actions={
          <Button variant="quiet" icon={RefreshCw} onClick={reload} pending={loading} pendingLabel="Reloading…">
            Reload
          </Button>
        }
      />

      {loadError &&
        (state === null ? (
          <ErrorState title="Couldn't load the active disaster" detail={loadError} onRetry={reload} retrying={loading} />
        ) : (
          <RetryBanner message={`Couldn’t refresh: ${loadError}. Showing what loaded earlier.`} onRetry={reload} retrying={loading} />
        ))}
      {action.feedback && <FeedbackBanner feedback={action.feedback} onDismiss={action.dismissFeedback} />}

      {/* Left: what is in force, and changing it. Right: the jobs that run
          alongside (fires, notifications). One column below 1280px. */}
      <div className="grid gap-6 xl:grid-cols-workspace">
        <div className="flex min-w-0 flex-col gap-6">
          {/* Tier 1: what is in force now, and what residents see. */}
          {state === null ? loading && <CurrentStateSkeleton /> : <CurrentState state={state} />}

          {/* Tier 2: changing it. Commanders only. */}
          <section aria-labelledby="change-disaster" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <h2 id="change-disaster" className="text-lg font-semibold text-ink">
                Change the active disaster
              </h2>
              <CommanderOnly />
            </div>
            {isCommander ? (
              <>
                {state === null && loading && <FormSkeleton />}
                {state !== null && (
                  <form onSubmit={submit} className="rounded-panel border border-line bg-surface p-6" aria-busy={action.busyKey !== null}>
                    <div className="grid gap-6 md:grid-cols-2">
                      <div className="flex min-w-0 flex-col gap-6">
                  <fieldset>
                    <legend className="text-sm font-semibold text-ink">Hazard</legend>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      {HAZARDS.map((h) => (
                        <ChoiceButton key={h} selected={hazard === h} onSelect={() => chooseHazard(h)} name="hazard" value={h}>
                          <HazardIcon hazard={h} />
                          {HAZARD_LABELS[h]}
                        </ChoiceButton>
                      ))}
                    </div>
                  </fieldset>

                  <fieldset>
                    <legend className="text-sm font-semibold text-ink">Level</legend>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      {LEVELS.map((l) => (
                        <ChoiceButton
                          key={l}
                          selected={level === l}
                          disabled={hazard === 'none' && l !== 'normal'}
                          onSelect={() => setLevel(l)}
                          name="level"
                          value={l}
                        >
                          <StatusBadge style={LEVEL_STYLES[l]} />
                        </ChoiceButton>
                      ))}
                    </div>
                    <p className="mt-2 text-sm text-ink-muted">
                      {hazard === 'none' ? 'With no hazard the level is always Normal.' : LEVEL_MEANING[level]}
                    </p>
                  </fieldset>

                  <div>
                    <label htmlFor="disaster-message" className="text-sm font-semibold text-ink">
                      Message <span className="font-normal text-ink-muted">(optional)</span>
                    </label>
                    <textarea
                      id="disaster-message"
                      rows={3}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      aria-describedby="disaster-message-count"
                      placeholder="For example: Signal No. 2 raised over Janiuay. Pre-emptive evacuation of riverside barangays."
                      className="mt-1 block w-full rounded-control border border-line-strong bg-surface px-3 py-2 text-base text-ink"
                    />
                    <p id="disaster-message-count" className={`mt-1 text-xs tabular-nums ${tooLong ? 'font-semibold text-status-blocked' : 'text-ink-muted'}`}>
                      {trimmed.length} / {MESSAGE_MAX} characters{tooLong ? '. Too long: shorten the message to save it.' : ''}
                    </p>
                  </div>
                      </div>
                      {/* Before and after, beside the fields: every click shows its effect. */}
                      <div className="flex min-w-0 flex-col gap-3">
                        <ResidentPreview hazard={hazard} level={level} message={trimmed || null} caption="After saving, residents see" />
                        <p className="text-sm text-ink-muted">
                          {unchanged ? (
                            'Same as what is in force now.'
                          ) : (
                            <>
                              Now: <span className="font-semibold text-ink">{residentBanner(state.hazard, state.level, state.message).headline}</span>
                            </>
                          )}
                        </p>
                      </div>
                    </div>
                <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-line pt-4">
                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    disabled={unchanged || tooLong}
                    pending={action.busyKey !== null}
                    pendingLabel="Saving…"
                  >
                    {hazard === 'none' ? 'Clear active disaster' : 'Set active disaster…'}
                  </Button>
                  <p className="text-xs text-ink-muted">
                    {unchanged ? 'This is already the current state.' : hazard === 'none' ? 'Applies without asking.' : 'You will be asked to confirm.'}
                  </p>
                </div>
                  </form>
                )}
              </>
            ) : (
              <p className="rounded-panel border border-line bg-surface p-4 text-sm text-ink">
                Only a commander can change the active disaster or send notifications to phones. You are signed in as{' '}
                <strong className="font-semibold">{role ?? 'an admin'}</strong>.
              </p>
            )}
          </section>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <FireMarkers isCommander={isCommander} />
          {isCommander && <SendNotification state={state} />}
        </div>
      </div>

      {action.confirmDialog}
    </Page>
  )
}

/**
 * Active fire markers, placed from the Overview map. Any admin can clear one.
 * Independent of the active disaster above, and display only (no routing effect).
 */
function FireMarkers({ isCommander }: { isCommander: boolean }) {
  const fmt = useTimeFormat()
  const [markers, setMarkers] = useState<IncidentMarker[] | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    let cancelled = false
    loadActiveIncidents()
      .then((next) => {
        if (cancelled) return
        setMarkers(next)
        setLoadError(null)
      })
      .catch((err: unknown) => {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : String(err))
      })
    return () => {
      cancelled = true
    }
  }, [reloadToken])

  const action = useFireMarkerActions(async () => {
    setMarkers(await loadActiveIncidents())
  })
  useLiveRefresh(async () => {
    try {
      setMarkers(await loadActiveIncidents())
      setLoadError(null)
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : String(err))
    }
  })

  return (
    <Panel
      icon={<HazardIcon hazard="fire" />}
      title={
        <>
          Active fires
          {markers && <span className="text-sm font-normal tabular-nums text-ink-muted">({markers.length})</span>}
        </>
      }
      description="Reported fire locations, marked from the Overview map. Separate from the active disaster, and they do not change any route."
      actions={
        <Button variant="quiet" icon={RefreshCw} onClick={() => setReloadToken((n) => n + 1)}>
          Reload
        </Button>
      }
      bodyClassName="flex flex-col gap-3 p-4"
    >
      {loadError &&
        (markers === null ? (
          <ErrorState title="Couldn't load the fire markers" detail={loadError} onRetry={() => setReloadToken((n) => n + 1)} />
        ) : (
          <RetryBanner message="Couldn’t refresh the fire markers. Showing the last list." onRetry={() => setReloadToken((n) => n + 1)} />
        ))}
      {action.feedback && <FeedbackBanner feedback={action.feedback} onDismiss={action.dismissFeedback} />}

      {markers === null ? (
        // Sized for the usual case, a one-line "No active fires".
        !loadError && <SkeletonRows label="Loading fire markers…" rows={1} rowClassName="h-5" />
      ) : markers.length === 0 ? (
        <p className="text-sm text-ink-muted">No active fires. Mark one from the Overview map when a fire is reported.</p>
      ) : (
        <ul className="divide-y divide-line">
          {markers.map((m) => {
            const busy = action.busyKey === `incident:${m.marker_id}`
            return (
              <li key={m.marker_id} className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0 flex-1">
                  <p className="inline-flex items-center gap-2 font-semibold text-ink">
                    <Flame aria-hidden="true" className="h-4 w-4 text-status-blocked" strokeWidth={2.25} />
                    {incidentLabel(m, fmt.clock)}
                  </p>
                  <p className={`mt-1 text-sm ${m.note ? 'whitespace-pre-line break-words text-ink' : 'italic text-ink-muted'}`}>
                    {m.note ?? 'No note.'}
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">
                    Marked by {m.createdByName ?? 'an unknown admin'} at{' '}
                    <span className="font-mono tabular-nums">
                      {m.latitude.toFixed(5)}, {m.longitude.toFixed(5)}
                    </span>
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {isCommander && (
                    <Button
                      onClick={() => action.notify(m)}
                      disabled={action.busyKey !== null}
                      pending={action.busyKey === `incident-push:${m.marker_id}`}
                      pendingLabel="Sending…"
                      aria-label={`Notify phones: ${incidentLabel(m, fmt.clock)}`}
                    >
                      Notify phones…
                    </Button>
                  )}
                  <Button
                    onClick={() => action.clear(m)}
                    disabled={action.busyKey !== null}
                    pending={busy}
                    pendingLabel="Clearing…"
                    aria-label={`Clear fire marker: ${incidentLabel(m, fmt.clock)}`}
                  >
                    Clear
                  </Button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {action.confirmDialog}
    </Panel>
  )
}

/**
 * Commanders: push an alert without changing anything, either the current
 * state again or a custom message. Asks before sending.
 */
function SendNotification({ state }: { state: DisasterState | null }) {
  const [text, setText] = useState<PushText>({ title: '', body: '' })
  const action = useAdminAction(async () => {})
  const problem = pushTextProblem(text)
  const active = state !== null && isHazard(state.hazard) && state.hazard !== 'none' && isLevel(state.level)

  function fillFromState() {
    if (state && isHazard(state.hazard) && isLevel(state.level)) setText(disasterPushText(state.hazard, state.level, state.message))
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (problem) return
    const sending = { title: text.title.trim(), body: text.body.trim() }
    action.request({
      key: 'push',
      label: 'the notification',
      confirm: {
        title: 'Send this notification to phones?',
        description: (
          <>
            <p>Every phone with alerts on gets this notification. It does not change the active disaster.</p>
            <div className="mt-3">
              <PushPreview text={sending} />
            </div>
          </>
        ),
        confirmLabel: 'Send notification',
        pendingLabel: 'Sending…',
      },
      run: async () => {
        return pushOutcome(sending, false)
      },
    })
  }

  return (
    <Panel
      title="Send notification"
      description="Resend the current state or send a custom message. At most one notification every 30 seconds, across all commanders."
      actions={<CommanderOnly />}
      bodyClassName="p-4"
    >
      <div role="note" className="mb-4 flex gap-3 rounded-panel border border-line bg-canvas px-4 py-3 text-sm text-ink">
        <Info aria-hidden="true" className="mt-px h-5 w-5 shrink-0 text-ink-muted" strokeWidth={2} />
        <p>
          Notifications reach phones that are online. Offline phones update the next time they connect. SMS and radio remain the
          main channel.
        </p>
      </div>
      {action.feedback && <FeedbackBanner feedback={action.feedback} onDismiss={action.dismissFeedback} className="mb-3" />}
      <form onSubmit={submit} className="flex flex-col gap-4" aria-busy={action.busyKey !== null}>
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={fillFromState} disabled={!active}>
            Fill from current state
          </Button>
          {!active && <span className="text-xs text-ink-muted">No active disaster to resend.</span>}
        </div>
        <PushTextFields idPrefix="custom-push" value={text} onChange={setText} />
        <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
          <Button type="submit" size="md" disabled={problem !== null} pending={action.busyKey !== null} pendingLabel="Sending…">
            Send notification…
          </Button>
          <p className="text-xs text-ink-muted">{problem ?? 'You will be asked to confirm.'}</p>
        </div>
      </form>
      {action.confirmDialog}
    </Panel>
  )
}

function CurrentState({ state }: { state: DisasterState }) {
  const active = state.hazard !== 'none'
  return (
    <section aria-labelledby="current-state" className="grid gap-6 rounded-panel border border-line bg-surface p-6 md:grid-cols-2">
      <div className="min-w-0">
        <h2 id="current-state" className="text-sm font-semibold text-ink-muted">
          In force now
        </h2>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-2 text-xl font-bold text-ink">
            {isHazard(state.hazard) && <HazardIcon hazard={state.hazard} className="h-6 w-6" />}
            {active ? hazardLabel(state.hazard) : 'No active disaster'}
          </span>
          <StatusBadge style={levelStyle(state.level)} />
        </div>
        <p className={`mt-3 text-base ${state.message ? 'whitespace-pre-line break-words text-ink' : 'italic text-ink-muted'}`}>
          {state.message ?? 'No message.'}
        </p>
        <p className="mt-3 text-xs text-ink-muted">
          {state.activatedAt ? (
            <>
              Set <RelativeTime iso={state.activatedAt} /> by {state.activatedByName ?? 'an unknown admin'}
            </>
          ) : (
            'Never set since this was created.'
          )}
        </p>
      </div>
      <ResidentPreview hazard={state.hazard} level={state.level} message={state.message} caption="What residents see" />
    </section>
  )
}

/** The same box as CurrentState while the first load runs. */
function CurrentStateSkeleton() {
  return (
    <div role="status" className="grid gap-6 rounded-panel border border-line bg-surface p-6 md:grid-cols-2">
      <span className="sr-only">Loading the active disaster…</span>
      <div aria-hidden="true" className="flex flex-col gap-3">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-12 w-full" />
      </div>
      {/* Caption, the banner box and the sync note, at ResidentPreview's heights. */}
      <div aria-hidden="true">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="mt-2 h-32 w-full" />
        <Skeleton className="mt-1 h-4 w-48" />
      </div>
    </div>
  )
}

/** The commander form's blocks at their real heights: fields beside the preview, then submit. */
function FormSkeleton() {
  return (
    <div role="status" className="rounded-panel border border-line bg-surface p-6">
      <span className="sr-only">Loading the form…</span>
      <div aria-hidden="true" className="grid gap-6 md:grid-cols-2">
        <div className="flex flex-col gap-6">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
        <div className="flex flex-col gap-3">
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-5 w-48" />
        </div>
      </div>
      <div aria-hidden="true" className="mt-6 border-t border-line pt-4">
        <Skeleton className="h-10 w-48" />
      </div>
    </div>
  )
}

/**
 * A plain preview of the residents' home banner for a state (residentBanner
 * mirrors the mobile app). Not a push: phones show it after their next sync.
 */
function ResidentPreview({ hazard, level, message, caption }: { hazard: string; level: string; message: string | null; caption: string }) {
  const banner = residentBanner(hazard, level, message)
  const quiet = hazard === 'none' || level === 'normal'
  return (
    <figure className="min-w-0">
      <figcaption className="text-sm font-semibold text-ink-muted">{caption}</figcaption>
      <div className="mt-2 rounded-panel border border-line-strong bg-canvas p-4">
        <p className="text-xs text-ink-muted">SmartEvac app, Home</p>
        <p className="mt-1 flex flex-wrap items-center gap-2 text-base font-semibold text-ink">
          {!quiet && isHazard(hazard) && <HazardIcon hazard={hazard} />}
          {banner.headline}
          {!quiet && <StatusBadge style={levelStyle(level)} />}
        </p>
        <p className="mt-1 whitespace-pre-line break-words text-sm text-ink">{banner.detail}</p>
        <p className="mt-2 text-xs text-ink-muted">
          Janiuay MDRRMO{banner.allowsHelpRequest ? '. Home offers “Request help” while this is active.' : ''}
        </p>
      </div>
      <p className="mt-1 text-xs text-ink-muted">Phones show this after their next sync.</p>
    </figure>
  )
}

function HazardIcon({ hazard, className = 'h-5 w-5' }: { hazard: Hazard; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={`shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={HAZARD_ICON_PATHS[hazard]} />
    </svg>
  )
}

/** A radio button that looks like a button: one choice per group. */
function ChoiceButton({
  selected,
  disabled = false,
  onSelect,
  name,
  value,
  children,
}: {
  selected: boolean
  disabled?: boolean
  onSelect: () => void
  name: string
  value: string
  children: ReactNode
}) {
  return (
    <label
      className={`flex h-12 cursor-pointer items-center justify-center gap-2 rounded-control border px-3 text-sm font-semibold has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent ${
        selected ? 'border-ink bg-sunken text-ink ring-1 ring-ink' : 'border-line-strong bg-surface text-ink hover:bg-sunken'
      } ${disabled ? 'cursor-not-allowed opacity-40' : ''}`}
    >
      <input type="radio" name={name} value={value} checked={selected} disabled={disabled} onChange={onSelect} className="sr-only" />
      {children}
    </label>
  )
}

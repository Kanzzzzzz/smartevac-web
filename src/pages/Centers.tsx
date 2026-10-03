import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useAuth } from '../auth/authContext'
import { FeedbackBanner } from '../components/FeedbackBanner'
import { ScopeToggle } from '../components/ScopeToggle'
import { Building2, ChevronRight, House, Minus, Plus, RefreshCw } from 'lucide-react'
import { Button } from '../components/ui/Button'
import { CommanderOnly } from '../components/CommanderOnly'
import { Page, PageHeader } from '../components/ui/PageHeader'
import { RelativeTime } from '../components/ui/RelativeTime'
import { EmptyState, ErrorState, RetryBanner, Skeleton } from '../components/ui/States'
import { DataBar, Ring } from '../components/ui/Visualizers'
import { StatusBadge } from '../components/StatusBadge'
import { StatusIcon } from '../components/StatusIcon'
import { StatusSelect } from '../components/StatusSelect'
import { ShelterBadge } from '../components/ShelterBadge'
import {
  adjustCenterOccupancy,
  loadCenters,
  setCenterShelter,
  setCenterStatus,
  type AdjustOccupancyResult,
  type CenterRow,
} from '../lib/centers'
import { CENTER_STATUSES, statusStyle, type CenterStatus } from '../lib/centerStatus'
import { useLiveRefresh } from '../lib/liveContext'
import { useAdminAction } from '../lib/useAdminAction'

const STATUS_OPTIONS = CENTER_STATUSES.map((value) => ({ value, label: statusStyle(value).label }))

/**
 * Evacuation centers inside the Poblacion scope, with the ones outside it
 * hidden by default and revealed by the same toggle as Roads. Status goes through
 * set_center_status (only closing asks first, as in the mobile app);
 * occupancy goes through adjust_center_occupancy with delta = new - current.
 * Both are server-side: clamping, automatic Full/Open and "Closed stays
 * closed" are applied there, and this page reports what the server did.
 *
 * Each center is either a designated shelter or not. Only shelters track
 * occupancy; the others sit in a collapsed section below, without occupancy
 * controls. Only commanders can change the designation (set_center_shelter),
 * always after a confirm.
 */
export function CentersPage() {
  const { profile } = useAuth()
  const isCommander = profile.status === 'ready' && profile.profile.role === 'commander'
  const [centers, setCenters] = useState<CenterRow[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [reloadToken, setReloadToken] = useState(0)
  const [showOutOfScope, setShowOutOfScope] = useState(false)
  /** Unsaved occupancy entries, by center_id. */
  const [drafts, setDrafts] = useState<Record<number, string>>({})

  useEffect(() => {
    let cancelled = false
    loadCenters()
      .then((next) => {
        if (cancelled) return
        setCenters(next)
        setLoadError(null)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setLoadError(err instanceof Error ? err.message : String(err))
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
    setCenters(await loadCenters())
  })

  // Typed occupancy and note drafts live in `drafts`, so a live refresh leaves
  // them alone. A failed refresh keeps the cards on screen and says so.
  useLiveRefresh(async () => {
    try {
      setCenters(await loadCenters())
      setLoadError(null)
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : String(err))
    }
  })

  // Loads all centers (so the toggle can say how many are hidden) and filters
  // here, the same way Roads does.
  const visible = useMemo(
    () => (centers ?? []).filter((c) => showOutOfScope || c.inScope),
    [centers, showOutOfScope],
  )
  const shelters = useMemo(() => visible.filter((c) => c.isShelter), [visible])
  const nonShelters = useMemo(() => visible.filter((c) => !c.isShelter), [visible])
  const summary = useMemo(() => {
    const all = centers ?? []
    return {
      inScope: all.filter((c) => c.inScope).length,
      outside: all.filter((c) => !c.inScope).length,
      // Occupancy is only tracked at shelters.
      people: shelters.reduce((sum, c) => sum + c.current_occupancy, 0),
      capacity: shelters.reduce((sum, c) => sum + c.max_capacity, 0),
      byStatus: Object.fromEntries(CENTER_STATUSES.map((st) => [st, shelters.filter((c) => c.status === st).length])) as Record<CenterStatus, number>,
    }
  }, [centers, shelters])

  function setDraft(centerId: number, value: string | null) {
    setDrafts((prev) => {
      const next = { ...prev }
      if (value === null) delete next[centerId]
      else next[centerId] = value
      return next
    })
  }

  function changeStatus(center: CenterRow, next: CenterStatus) {
    if (next === center.status) return
    const name = center.center_name
    action.request({
      key: `center:${center.center_id}`,
      label: name,
      // Only closing asks first, matching the mobile app.
      confirm:
        next === 'closed'
          ? {
              title: `Close ${name}?`,
              description: 'Residents will no longer be routed here. This is recorded in the audit log.',
              confirmLabel: 'Close center',
              pendingLabel: 'Closing…',
            }
          : undefined,
      run: async () => {
        const r = await setCenterStatus(center.center_id, next)
        const applied = statusStyle(r.status).label
        if (r.status !== next) {
          // Only 'open' is ever overridden: a center at capacity stays full.
          return r.changed
            ? `${name} is at capacity (${r.current_occupancy} / ${r.max_capacity}), so it was set to ${applied}, not Open.`
            : `${name} is at capacity (${r.current_occupancy} / ${r.max_capacity}), so it stays ${applied}.`
        }
        return `${name} set to ${applied}.`
      },
    })
  }

  function saveOccupancy(center: CenterRow, target: number) {
    const delta = target - center.current_occupancy
    if (delta === 0) return
    action.request({
      key: `center:${center.center_id}`,
      label: center.center_name,
      run: async () => {
        const r = await adjustCenterOccupancy(center.center_id, delta)
        setDraft(center.center_id, null)
        return occupancyMessage(center.center_name, delta, r)
      },
    })
  }

  function changeShelter(center: CenterRow, next: boolean) {
    if (next === center.isShelter) return
    const name = center.center_name
    const people = center.current_occupancy
    action.request({
      key: `center:${center.center_id}`,
      label: name,
      confirm: next
        ? {
            title: `Designate ${name} as a shelter?`,
            description:
              'Its occupancy will be tracked here and it will appear on the Overview map. Recorded in the audit log. Residents’ phones do not use this yet.',
            confirmLabel: 'Designate as shelter',
          }
        : {
            title: `Remove ${name}’s shelter designation?`,
            description:
              'It moves to “Not designated shelters”, its occupancy controls are hidden' +
              (people > 0 ? ` (the ${people} people recorded there stay recorded)` : '') +
              ', and it no longer appears on the Overview map. Recorded in the audit log. Residents’ phones do not use this yet.',
            confirmLabel: 'Remove designation',
          },
      run: async () => {
        const r = await setCenterShelter(center.center_id, next)
        if (!r.changed) return `${name} was already ${next ? 'a shelter' : 'not a designated shelter'}. Nothing changed.`
        return next ? `${name} is now a designated shelter.` : `${name} is no longer a designated shelter.`
      },
    })
  }

  function card(center: CenterRow) {
    return (
      <CenterCard
        key={center.center_id}
        center={center}
        draft={drafts[center.center_id] ?? null}
        busy={action.busyKey === `center:${center.center_id}`}
        anyBusy={action.busyKey !== null}
        onDraft={(value) => setDraft(center.center_id, value)}
        onStatus={(next) => changeStatus(center, next)}
        onSaveOccupancy={(target) => saveOccupancy(center, target)}
        isCommander={isCommander}
        onShelter={(next) => changeShelter(center, next)}
      />
    )
  }

  return (
    <Page width="medium">
      <PageHeader
        title="Evacuation centers"
        description="Status and occupancy at each center. Occupancy is tracked only at designated shelters."
        actions={
          <Button variant="quiet" icon={RefreshCw} onClick={reload} pending={loading} pendingLabel="Reloading…">
            Reload
          </Button>
        }
      />

      {/* Tier 1: how full the shelters are. */}
      <ShelterTotals loaded={centers !== null} summary={summary} shelterCount={shelters.length} />

      {loadError &&
        (centers === null ? (
          <ErrorState title="Couldn't load the centers" detail={loadError} onRetry={reload} retrying={loading} />
        ) : (
          <RetryBanner message={`Couldn’t refresh: ${loadError}. Showing what loaded earlier.`} onRetry={reload} retrying={loading} />
        ))}

      {action.feedback && <FeedbackBanner feedback={action.feedback} onDismiss={action.dismissFeedback} />}

      {summary.outside > 0 && (
        <ScopeToggle checked={showOutOfScope} onChange={setShowOutOfScope}>
          Show {summary.outside} centers outside Poblacion scope
        </ScopeToggle>
      )}

      {centers === null ? (
        !loadError && (
          <div role="status" className="flex flex-col gap-3">
            <span className="sr-only">Loading centers…</span>
            <Skeleton className="h-7 w-56" />
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-48 w-full" />
            ))}
          </div>
        )
      ) : (
        <>
          {/* Tier 2: the shelters, where people are. */}
          <section aria-labelledby="shelters-heading" className="flex flex-col gap-3">
            <h2 id="shelters-heading" className="flex h-7 items-center gap-2 text-lg font-semibold text-ink">
              <House aria-hidden="true" className="h-5 w-5" strokeWidth={2} />
              Designated shelters
              <span className="text-base font-normal tabular-nums text-ink-muted">({shelters.length})</span>
            </h2>
            {shelters.length === 0 ? (
              <EmptyState
                icon={Building2}
                title={`No designated shelters${showOutOfScope ? '' : ' in Poblacion scope'}`}
                description={
                  isCommander
                    ? 'Designate a place as a shelter from the list below to track its occupancy here.'
                    : 'A commander can designate a place as a shelter from the list below.'
                }
              />
            ) : (
              <ul className="flex flex-col gap-3">{shelters.map(card)}</ul>
            )}
          </section>

          {/* Tier 3: listed places that do not shelter anyone. Collapsed by default. */}
          {nonShelters.length > 0 && (
            <details className="group rounded-panel border border-line bg-canvas">
              <summary className="flex h-12 cursor-pointer list-none items-center gap-2 rounded-panel px-4 text-sm font-semibold text-ink hover:bg-sunken">
                <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 transition-transform group-open:rotate-90" strokeWidth={2.25} />
                Not designated shelters
                <span className="font-normal tabular-nums text-ink-muted">({nonShelters.length})</span>
              </summary>
              <div className="px-4 pb-4">
                <p className="mb-3 text-sm text-ink-muted">
                  Occupancy is not tracked here, and these places are not shown on the Overview map.
                  {!isCommander && ' Only a commander can designate one as a shelter.'}
                </p>
                <ul className="flex flex-col gap-3">{nonShelters.map(card)}</ul>
              </div>
            </details>
          )}
        </>
      )}

      {action.confirmDialog}
    </Page>
  )
}

/** People sheltered against capacity, and how many shelters are open, full or closed. Same box while loading. */
function ShelterTotals({
  loaded,
  summary,
  shelterCount,
}: {
  loaded: boolean
  summary: { people: number; capacity: number; inScope: number; outside: number; byStatus: Record<CenterStatus, number> }
  shelterCount: number
}) {
  return (
    <section aria-label="Shelter totals" className="flex min-h-24 flex-wrap items-center gap-x-8 gap-y-4 rounded-panel border border-line bg-surface p-4">
      {loaded ? (
        <>
          <div className="flex items-center gap-3">
            <Ring value={summary.people} max={summary.capacity} label="Shelter capacity in use" size={64} />
            <p className="text-sm text-ink-muted">
              <span className="text-2xl font-bold tabular-nums text-ink">{summary.people.toLocaleString()}</span>
              <span className="tabular-nums"> / {summary.capacity.toLocaleString()}</span> people
              <span className="block">
                {Math.max(0, summary.capacity - summary.people).toLocaleString()} places free in {shelterCount}{' '}
                {shelterCount === 1 ? 'shelter' : 'shelters'}
              </span>
            </p>
          </div>
          <dl className="flex flex-wrap gap-x-6 gap-y-2">
            {CENTER_STATUSES.map((st) => (
              <div key={st} className="flex items-center gap-2">
                <dt className="flex items-center gap-2 text-sm text-ink-muted">
                  <StatusIcon style={statusStyle(st)} size={18} />
                  {statusStyle(st).label}
                </dt>
                <dd className="text-lg font-bold tabular-nums text-ink">{summary.byStatus[st]}</dd>
              </div>
            ))}
          </dl>
          <p className="ml-auto text-sm text-ink-muted">
            <span className="tabular-nums">{summary.inScope}</span> centers in Poblacion scope
            {summary.outside > 0 && (
              <>
                , <span className="tabular-nums">{summary.outside}</span> outside
              </>
            )}
          </p>
        </>
      ) : (
        <div role="status" className="flex w-full items-center gap-8">
          <span className="sr-only">Loading shelter totals…</span>
          <Skeleton className="h-16 w-16 rounded-full" />
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-6 w-64" />
        </div>
      )}
    </section>
  )
}

/** Describes what the server actually did, including clamping and automatic status. */
function occupancyMessage(name: string, requested: number, r: AdjustOccupancyResult): string {
  if (r.applied_delta === 0) {
    return requested > 0
      ? `${name} is already at capacity (${r.current_occupancy} / ${r.max_capacity}); no one was added.`
      : `${name} is already empty; no one was removed.`
  }
  const before = r.current_occupancy - r.applied_delta
  let message = `${name}: ${before} → ${r.current_occupancy} / ${r.max_capacity} people (${signed(r.applied_delta)}).`
  if (r.applied_delta !== requested) {
    message += ` Stopped at ${requested > 0 ? `capacity (${r.max_capacity})` : '0'}: ${signed(requested)} was requested.`
  }
  if (r.auto_status_changed) message += ` Status changed automatically to ${statusStyle(r.status).label}.`
  else if (r.status === 'closed') message += ' It stays Closed.'
  return message
}

function signed(n: number): string {
  return n > 0 ? `+${n}` : String(n)
}

function CenterCard({
  center,
  draft,
  busy,
  anyBusy,
  onDraft,
  onStatus,
  onSaveOccupancy,
  isCommander,
  onShelter,
}: {
  center: CenterRow
  draft: string | null
  busy: boolean
  anyBusy: boolean
  onDraft: (value: string | null) => void
  onStatus: (next: CenterStatus) => void
  onSaveOccupancy: (target: number) => void
  isCommander: boolean
  onShelter: (next: boolean) => void
}) {
  const id = center.center_id
  const value = draft ?? String(center.current_occupancy)
  const parsed = /^\d+$/.test(value.trim()) ? Number(value.trim()) : null
  const changed = parsed !== null && parsed !== center.current_occupancy

  function step(by: number) {
    const base = parsed ?? center.current_occupancy
    const next = Math.min(center.max_capacity, Math.max(0, base + by))
    onDraft(next === center.current_occupancy ? null : String(next))
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (parsed !== null && changed) onSaveOccupancy(parsed)
  }

  return (
    <li className={`rounded-panel border border-line bg-surface p-4 ${busy ? 'opacity-70' : ''}`} aria-busy={busy}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-lg font-semibold text-ink">{center.center_name}</h3>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            {!center.inScope && (
              <span className="inline-flex h-6 items-center gap-1 rounded-control border border-dashed border-line-strong bg-canvas px-2 text-xs font-medium text-ink">
                <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6">
                  <circle cx="8" cy="8" r="6" strokeDasharray="2.5 2" />
                </svg>
                Outside Poblacion scope
              </span>
            )}
            <ShelterBadge isShelter={center.isShelter} />
            <span className="text-xs text-ink-muted">
              {center.updated_at && center.updatedByName ? (
                <>
                  Updated <RelativeTime iso={center.updated_at} /> by {center.updatedByName}
                </>
              ) : (
                'No admin change on record'
              )}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge style={statusStyle(center.status)} />
          <StatusSelect
            id={`center-status-${id}`}
            label={`Change status for ${center.center_name}`}
            status={center.status}
            options={STATUS_OPTIONS}
            disabled={anyBusy}
            onChange={onStatus}
          />
        </div>
      </div>

      {isCommander && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button onClick={() => onShelter(!center.isShelter)} disabled={anyBusy}>
            {center.isShelter ? 'Remove shelter designation…' : 'Designate as shelter…'}
          </Button>
          <CommanderOnly />
        </div>
      )}

      {center.isShelter && (
        <div className="mt-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-t border-line pt-4">
          <DataBar
            className="min-w-48 max-w-md flex-1"
            value={center.current_occupancy}
            max={center.max_capacity}
            unit="people"
            label={`Occupancy of ${center.center_name}`}
          />

          <form onSubmit={submit} className="flex flex-col items-start gap-1">
            <label htmlFor={`occupancy-${id}`} className="text-xs font-semibold text-ink-muted">
              Set occupancy
            </label>
            <div className="flex items-center gap-2">
              <Button
                size="md"
                square
                onClick={() => step(-1)}
                disabled={anyBusy}
                aria-label={`One fewer person at ${center.center_name}`}
              >
                <Minus aria-hidden="true" className="h-5 w-5 shrink-0" />
              </Button>
              <input
                id={`occupancy-${id}`}
                type="number"
                inputMode="numeric"
                min={0}
                step={1}
                value={value}
                disabled={anyBusy}
                // Select the whole number on focus so typing replaces it: typing
                // "50" into "100" must mean 50, not 50100 (a huge increase where
                // a decrease was meant).
                onFocus={(event) => event.target.select()}
                onChange={(event) => onDraft(event.target.value === String(center.current_occupancy) ? null : event.target.value)}
                className="h-10 w-24 rounded-control border border-line-strong bg-surface px-3 text-right text-base tabular-nums text-ink disabled:opacity-50"
              />
              <Button
                size="md"
                square
                onClick={() => step(1)}
                disabled={anyBusy}
                aria-label={`One more person at ${center.center_name}`}
              >
                <Plus aria-hidden="true" className="h-5 w-5 shrink-0" />
              </Button>
              {/* Ink only once there is something to save: one primary at a time. */}
              <Button
                type="submit"
                size="md"
                variant={changed ? 'primary' : 'secondary'}
                disabled={anyBusy || !changed}
                pending={busy}
                pendingLabel="Saving…"
              >
                Save
              </Button>
            </div>
            <p className="min-h-4 text-xs tabular-nums text-ink-muted" aria-live="polite">
              {parsed === null
                ? 'Enter a whole number of people (0 or more).'
                : changed
                  ? `${signed(parsed - center.current_occupancy)} people` +
                    (parsed > center.max_capacity ? `, above capacity: it will stop at ${center.max_capacity}` : '')
                  : ''}
            </p>
          </form>
        </div>
      )}
    </li>
  )
}

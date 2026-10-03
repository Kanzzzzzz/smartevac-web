import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type FocusEvent, type KeyboardEvent, type PointerEvent } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import { hazardLabel, levelStyle, type DisasterState } from '../lib/disaster'
import { SETTINGS_TAB, TABS } from '../pages/tabs'
import { BrandMark } from './BrandMark'
import { StatusIcon } from './StatusIcon'

/** Hover intent: open after the pointer rests this long, close this long after it leaves. */
const OPEN_DELAY_MS = 120
const CLOSE_DELAY_MS = 250

/** Devices without hover (touch screens) get a menu button instead of hover intent. */
function useNoHover(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia('(hover: none)')
      query.addEventListener('change', onChange)
      return () => query.removeEventListener('change', onChange)
    },
    () => window.matchMedia('(hover: none)').matches,
    () => false,
  )
}

/**
 * The navigation rail. The layout reserves its 64px collapsed width and
 * nothing more: the expanded state is an overlay that slides and fades over
 * the page (transform and opacity only), so opening it never moves the map
 * or any content. Opens on hover intent, on keyboard focus inside it, or by
 * the menu button on touch devices; closes when the pointer or focus leaves,
 * and on Esc. Labels stay in the DOM while collapsed, so every link keeps its
 * accessible name.
 */
export function NavRail({ newHelp, disaster }: { newHelp: number; disaster: DisasterState | null }) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLElement>(null)
  const timer = useRef<number | undefined>(undefined)
  const noHover = useNoHover()
  const location = useLocation()

  const schedule = useCallback((next: boolean, delay: number) => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setOpen(next), delay)
  }, [])
  useEffect(() => () => window.clearTimeout(timer.current), [])

  // Following a link closes the overlay.
  const [path, setPath] = useState(location.pathname)
  if (path !== location.pathname) {
    setPath(location.pathname)
    setOpen(false)
  }

  // On touch, a tap anywhere outside closes it.
  useEffect(() => {
    if (!open || !noHover) return
    function onDown(event: globalThis.PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open, noHover])

  function onPointerEnter(event: PointerEvent) {
    if (event.pointerType === 'mouse' || event.pointerType === 'pen') schedule(true, OPEN_DELAY_MS)
  }
  function onPointerLeave(event: PointerEvent) {
    if (event.pointerType === 'mouse' || event.pointerType === 'pen') schedule(false, CLOSE_DELAY_MS)
  }
  function onFocus(event: FocusEvent) {
    // Keyboard focus only: a mouse click on a link is already hovering.
    if ((event.target as HTMLElement).matches(':focus-visible')) {
      window.clearTimeout(timer.current)
      setOpen(true)
    }
  }
  function onBlur(event: FocusEvent) {
    if (!rootRef.current?.contains(event.relatedTarget as Node | null)) {
      window.clearTimeout(timer.current)
      setOpen(false)
    }
  }
  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape' && open) {
      event.stopPropagation()
      window.clearTimeout(timer.current)
      setOpen(false)
    }
  }

  const hazardActive = disaster !== null && disaster.hazard !== 'none'
  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `relative flex h-10 items-center gap-3 overflow-hidden rounded-full px-3 text-sm ${open ? 'w-rail-item' : 'w-12'} ${
      isActive ? 'bg-ink font-semibold text-surface' : 'font-medium text-ink-muted hover:bg-sunken hover:text-ink'
    }`
  const motion = 'transition-overlay duration-200 ease-out motion-reduce:transition-none'

  return (
    <aside
      ref={rootRef}
      aria-label="Main navigation"
      data-print="hide"
      data-open={open}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      onFocus={onFocus}
      onBlur={onBlur}
      onKeyDown={onKeyDown}
      className="fixed inset-y-0 left-0 z-40 flex w-rail flex-col border-r border-line bg-canvas"
    >
      {/* The expanded ground: wider than the rail, decorative, and only
          hit-testable while open (so the map under it stays clickable). */}
      <div
        aria-hidden="true"
        className={`absolute inset-y-0 left-0 w-rail-open border-r border-line bg-canvas shadow-overlay ${motion} ${
          open ? 'pointer-events-auto translate-x-0 opacity-100' : 'pointer-events-none -translate-x-4 opacity-0'
        }`}
      />

      <div className="relative flex h-14 shrink-0 items-center gap-3 px-4">
        <BrandMark />
        <div className={`min-w-0 whitespace-nowrap ${motion} ${open ? 'opacity-100' : 'pointer-events-none opacity-0'}`}>
          <p className="font-bold leading-5 text-ink">SmartEvac</p>
          <p className="text-xs text-ink-muted">Poblacion, Janiuay</p>
        </div>
      </div>

      {noHover && (
        <div className="relative px-2 pb-2">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label={open ? 'Close menu' : 'Open menu'}
            className="flex h-10 w-12 items-center justify-center rounded-control text-ink hover:bg-sunken"
          >
            {open ? <X aria-hidden="true" className="h-5 w-5" /> : <Menu aria-hidden="true" className="h-5 w-5" />}
          </button>
        </div>
      )}

      <nav aria-label="Dashboard sections" className="relative flex min-h-0 flex-1 flex-col px-2">
        <ul className="flex flex-col gap-1">
          {TABS.map(({ path: to, label, icon: Icon }) => {
            const helpBadge = to === 'help' && newHelp > 0
            const alertMarker = to === 'alerts' && hazardActive
            return (
              <li key={to}>
                <NavLink to={to} className={linkClass}>
                  <span className="relative flex h-6 w-6 shrink-0 items-center justify-center">
                    <Icon aria-hidden="true" className="h-5 w-5" strokeWidth={1.9} />
                    {helpBadge && (
                      <span
                        aria-hidden="true"
                        className="absolute -right-2 -top-2 rounded-full bg-status-blocked px-1 text-xs font-bold leading-4 tabular-nums text-on-status"
                      >
                        {newHelp > 99 ? '99+' : newHelp}
                      </span>
                    )}
                    {alertMarker && (
                      <span aria-hidden="true" className="absolute -right-2 -top-2">
                        <StatusIcon style={levelStyle(disaster.level)} size={16} />
                      </span>
                    )}
                  </span>
                  <span className={`whitespace-nowrap ${motion} ${open ? 'translate-x-0 opacity-100' : '-translate-x-2 opacity-0'}`}>
                    {label}
                    {helpBadge && <span className="sr-only">, {newHelp} new {newHelp === 1 ? 'request' : 'requests'}</span>}
                    {alertMarker && (
                      <span className="sr-only">
                        , active alert: {hazardLabel(disaster.hazard)}, {levelStyle(disaster.level).label}
                      </span>
                    )}
                  </span>
                </NavLink>
              </li>
            )
          })}
        </ul>
        {/* Pinned to the bottom, apart from the destinations above. Same link, pill and behavior. */}
        <ul className="mt-auto flex flex-col gap-1 border-t border-line pt-2">
          <li>
            <NavLink to={SETTINGS_TAB.path} className={linkClass}>
              <span className="relative flex h-6 w-6 shrink-0 items-center justify-center">
                <SETTINGS_TAB.icon aria-hidden="true" className="h-5 w-5" strokeWidth={1.9} />
              </span>
              <span className={`whitespace-nowrap ${motion} ${open ? 'translate-x-0 opacity-100' : '-translate-x-2 opacity-0'}`}>{SETTINGS_TAB.label}</span>
            </NavLink>
          </li>
        </ul>
      </nav>

      <p
        className={`relative whitespace-nowrap px-4 py-3 text-xs text-ink-muted ${motion} ${open ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
        aria-hidden={!open}
      >
        MDRRMO command center
      </p>
    </aside>
  )
}

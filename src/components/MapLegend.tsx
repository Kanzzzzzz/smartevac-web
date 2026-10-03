import { useId, useRef, type KeyboardEvent } from 'react'
import { ChevronDown, ChevronUp, ListTree } from 'lucide-react'
import { CENTER_STATUSES, STATUS_STYLES } from '../lib/centerStatus'
import { ROAD_STATUSES, ROAD_STATUS_STYLES } from '../lib/roadStatus'
import { HAZARD_ICON_PATHS } from '../lib/disaster'
import { usePreference } from '../lib/usePreference'
import { mapPalette } from '../theme/mapPalette'
import { ON_STATUS_CSS, OUTLINE_CSS, statusCss } from '../theme/statusCss'
import { STATUS_COLORS } from '../theme/tokens'
import { StatusIcon } from './StatusIcon'
import { SosIcon } from './TopBar'

/**
 * Key for the map symbols: a "Legend" pill, collapsed by default, that opens
 * upwards to the keys only (counts live in the attention drawer). Esc inside
 * it closes it and returns focus to the pill.
 */
export function MapLegend({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const panelId = useId()
  const buttonRef = useRef<HTMLButtonElement>(null)
  // Line swatches match the map's own colors on the current basemap.
  const [mapStyle] = usePreference('mapStyle')
  const palette = mapPalette(mapStyle)

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape' && open) {
      event.stopPropagation()
      onOpenChange(false)
      buttonRef.current?.focus()
    }
  }

  return (
    <div className="flex min-h-0 flex-col items-start gap-2" onKeyDown={onKeyDown}>
      {open && (
        <section
          id={panelId}
          aria-label="Map legend"
          className="min-h-0 overflow-y-auto rounded-panel border border-line bg-surface p-3 text-sm text-ink shadow-raised"
        >
          <div className="grid grid-cols-2 gap-x-6 gap-y-3">
            <div>
              <h2 className="mb-1 text-xs font-semibold text-ink-muted">Road segments</h2>
              <ul>
                {ROAD_STATUSES.map((status) => {
                  const style = ROAD_STATUS_STYLES[status]
                  const lineColor = status === 'open' ? palette.openRoad : palette.status(style.color)
                  return (
                    <li key={status} className="flex h-6 items-center gap-2">
                      <span aria-hidden="true" className="h-1 w-4 rounded-full" style={{ backgroundColor: lineColor }} />
                      {status === 'open' ? <span aria-hidden="true" className="w-4" /> : <StatusIcon style={style} size={16} />}
                      <span className="font-medium">{style.label}</span>
                    </li>
                  )
                })}
              </ul>
            </div>
            <div>
              <h2 className="mb-1 text-xs font-semibold text-ink-muted">Shelters</h2>
              <ul>
                {CENTER_STATUSES.map((status) => (
                  <li key={status} className="flex h-6 items-center gap-2">
                    <StatusIcon style={STATUS_STYLES[status]} size={18} />
                    <span className="font-medium">{STATUS_STYLES[status].label}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="col-span-2 border-t border-line pt-2">
              <h2 className="mb-1 text-xs font-semibold text-ink-muted">Incidents</h2>
              <ul className="flex gap-6">
                <li className="flex h-6 items-center gap-2">
                  <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0">
                    <circle cx="12" cy="12" r="10.5" style={{ fill: statusCss(STATUS_COLORS.blocked), stroke: OUTLINE_CSS }} strokeWidth="1.5" />
                    <path
                      d={HAZARD_ICON_PATHS.fire}
                      transform="translate(12 12.4) scale(0.62) translate(-12 -12)"
                      fill="none"
                      style={{ stroke: ON_STATUS_CSS }}
                      strokeWidth="2.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <span className="font-medium">Fire reported</span>
                </li>
                <li className="flex h-6 items-center gap-2">
                  <SosIcon />
                  <span className="font-medium">Help needed</span>
                </li>
              </ul>
            </div>
          </div>
          <p className="mt-2 text-xs text-ink-muted">Click a segment to change its status.</p>
        </section>
      )}
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => onOpenChange(!open)}
        className="inline-flex h-8 shrink-0 items-center gap-2 rounded-full border border-line-strong bg-surface px-3 text-sm font-semibold text-ink shadow-raised hover:bg-sunken"
      >
        <ListTree aria-hidden="true" className="h-4 w-4" strokeWidth={2} />
        Legend
        {open ? <ChevronDown aria-hidden="true" className="h-4 w-4" /> : <ChevronUp aria-hidden="true" className="h-4 w-4" />}
      </button>
    </div>
  )
}

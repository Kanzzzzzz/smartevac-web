import { STATUS_COLORS } from './tokens'

// Status styles name their color by its light-theme hex (centerStatus.ts,
// roadStatus.ts, …). On the page they are drawn through the theme's CSS
// variable for that status instead, so the dark theme recolors every badge,
// icon and bar without the styles changing. The map has its own palette
// (mapPalette.ts), since MapLibre cannot read CSS variables.

const KEY_BY_HEX = new Map(Object.entries(STATUS_COLORS).map(([key, hex]) => [hex.toLowerCase(), key]))

/** "rgb(var(--c-status-open))", or with alpha; a color that is not a status passes through. */
export function statusCss(hex: string, alpha?: number): string {
  const key = KEY_BY_HEX.get(hex.toLowerCase())
  if (!key) return hex
  return alpha === undefined ? `rgb(var(--c-status-${key}))` : `rgb(var(--c-status-${key}) / ${alpha})`
}

/** Glyphs on a status fill: white in light, dark in dark. */
export const ON_STATUS_CSS = 'rgb(var(--c-on-status))'
/** The outline that separates an icon from the ground it sits on. */
export const OUTLINE_CSS = 'rgb(var(--c-surface))'

// Shared status-badge geometry. centerStatus.ts (evacuation centers) and
// roadStatus.ts (roads) each pick a distinct shape+glyph combination from
// this vocabulary for their own status values, so within either domain a
// status is never carried by color alone. StatusIcon.tsx draws these as
// inline <svg>, and MapView.tsx rasterises the same path strings onto a
// canvas for map markers, so the two can never drift apart.

/** SVG viewBox size (square) that every path below is drawn on. */
export const ICON_VIEWBOX = 24

export type StatusShape = 'circle' | 'diamond' | 'square' | 'triangle'

export const SHAPE_PATHS: Record<StatusShape, string> = {
  circle: 'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20z',
  diamond: 'M12 1.2 22.8 12 12 22.8 1.2 12z',
  square: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z',
  triangle: 'M12 2.5 22.8 21.5H1.2z',
}

export type StatusGlyph = 'check' | 'exclaim' | 'cross' | 'question' | 'info'

/** Stroked in white on top of the shape. */
export const GLYPH_PATHS: Record<StatusGlyph, string> = {
  check: 'M7.5 12.3l3 3 6-6.3',
  exclaim: 'M12 7v5.5M12 16.4v.2',
  cross: 'M8.5 8.5l7 7M15.5 8.5l-7 7',
  question: 'M9.6 9.6a2.4 2.4 0 1 1 3.4 2.2c-.6.3-1 .8-1 1.5v.4M12 16.6v.2',
  info: 'M12 11v5.5M12 7.6v.2',
}

export interface StatusStyle {
  label: string
  color: string
  shape: StatusShape
  glyph: StatusGlyph
}

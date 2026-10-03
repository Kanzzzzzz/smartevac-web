// Design tokens: the one source for the Tailwind theme (tailwind.config.ts),
// the CSS variables it emits, the map's canvas colors and the contrast test.
// See DESIGN.md for what each one is for.

/** Interface colors. None of them carries a status. */
export const UI_COLORS = {
  /** Survey: page and sidebar ground. */
  canvas: '#E9ECE7',
  /** Sheet: panels, tables, dialogs, header. Also the text on ink. */
  surface: '#FBFCFA',
  /** Table headers, hover rows, inset areas. */
  sunken: '#E0E5DF',
  /** Basalt: text, primary buttons, selected states. */
  ink: '#1A1F21',
  /** Primary button hover. */
  'ink-raised': '#363E41',
  /** Lichen: secondary text. */
  'ink-muted': '#4D5759',
  /** Decorative dividers only (no contrast requirement). */
  line: '#D2D8D1',
  /** Rule: control borders, 3:1 against every ground. */
  'line-strong': '#737D78',
  /** Signal: focus ring only. Never a fill or text. */
  accent: '#00707F',
  /** Glyphs and counts drawn on a status fill (white here, dark in the dark theme). */
  'on-status': '#FFFFFF',
} as const

/**
 * The dark theme: the same names, so every class and pair carries over.
 * Grounds step up in lightness from canvas to sunken; text and rules are
 * light. See DESIGN.md, "Dark theme".
 */
export const UI_COLORS_DARK: Record<keyof typeof UI_COLORS, string> = {
  canvas: '#111618',
  surface: '#192023',
  sunken: '#232B2F',
  ink: '#E7ECEA',
  'ink-raised': '#C6CFCC',
  'ink-muted': '#A9B3B1',
  line: '#2E373B',
  'line-strong': '#7D898C',
  accent: '#4CC3D2',
  'on-status': '#111618',
}

/**
 * Status colors, shared with the mobile app's StatusColors (light theme).
 * Reserved for status: always paired with an icon shape and a label.
 */
export const STATUS_COLORS = {
  open: '#0B6B3A',
  'open-bg': '#D8F3E3',
  full: '#8A4B00',
  'full-bg': '#FFE9C7',
  closed: '#454F59',
  'closed-bg': '#E4E8EC',
  blocked: '#A51D1D',
  'blocked-bg': '#FFDAD6',
  flooded: '#0B4F9C',
  'flooded-bg': '#D6E6FF',
  damaged: '#5B3FA8',
  'damaged-bg': '#E8DEFF',
  help: '#9D174D',
  'help-bg': '#FCE1EC',
} as const

/**
 * Status colors in the dark theme: the same meanings, lightened so labels
 * read on dark grounds, with dark tints. Icon glyphs become dark (on-status).
 */
export const STATUS_COLORS_DARK: Record<keyof typeof STATUS_COLORS, string> = {
  open: '#5CCB8A',
  'open-bg': '#123122',
  full: '#EFB54A',
  'full-bg': '#382A10',
  closed: '#AEB8C2',
  'closed-bg': '#272E34',
  blocked: '#FF8C82',
  'blocked-bg': '#3F1A18',
  flooded: '#80B6FF',
  'flooded-bg': '#13284A',
  damaged: '#C3AAFF',
  'damaged-bg': '#2A2147',
  help: '#FF86B6',
  'help-bg': '#3D172A',
}

/** Map-only colors (drawn on the canvas, not used by components). */
export const MAP_COLORS = {
  /** Open road line: neutral, because blue means flooded. */
  openRoad: '#475569',
  /** Selection casing under the picked segment. */
  selectedRoad: '#FACC15',
  halo: '#FFFFFF',
} as const

/** The map's own colors on OpenFreeMap's Dark basemap. */
export const MAP_COLORS_DARK: Record<keyof typeof MAP_COLORS, string> = {
  /** Open roads: light slate, so they read on the near-black basemap. */
  openRoad: '#9AA8B9',
  selectedRoad: '#FACC15',
  halo: '#111618',
}

export type Theme = 'light' | 'dark'

export type UiColor = keyof typeof UI_COLORS
export type StatusColor = keyof typeof STATUS_COLORS

/** "#1A1F21" -> "26 31 33", for rgb(var(--c-…) / <alpha-value>). */
export function hexToChannels(hex: string): string {
  const n = Number.parseInt(hex.slice(1), 16)
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`
}

/**
 * Spacing for padding, margin and gap: the 4px scale and nothing else. In rem
 * (16px base), so the Text size setting scales spacing with the type.
 */
export const SPACE = {
  0: '0px',
  px: '1px',
  1: '0.25rem',
  2: '0.5rem',
  3: '0.75rem',
  4: '1rem',
  6: '1.5rem',
  8: '2rem',
  12: '3rem',
} as const

/** Six steps: [size, { lineHeight }], in rem (12/16, 14/20, 16/24, 20/28, 24/32, 32/36 px at the default size). */
export const FONT_SIZE = {
  xs: ['0.75rem', { lineHeight: '1rem' }],
  sm: ['0.875rem', { lineHeight: '1.25rem' }],
  base: ['1rem', { lineHeight: '1.5rem' }],
  lg: ['1.25rem', { lineHeight: '1.75rem' }],
  xl: ['1.5rem', { lineHeight: '2rem' }],
  '2xl': ['2rem', { lineHeight: '2.25rem' }],
} as const

export const FONT_WEIGHT = {
  normal: '400',
  medium: '500',
  semibold: '600',
  bold: '650',
} as const

export const FONT_FAMILY = {
  sans: ['"Atkinson Hyperlegible Next Variable"', 'system-ui', 'sans-serif'],
  mono: ['"Atkinson Hyperlegible Mono Variable"', 'ui-monospace', 'monospace'],
}

/** Controls vs panels; full is for status badges and counts only. */
export const RADIUS = {
  none: '0px',
  control: '6px',
  panel: '10px',
  full: '9999px',
} as const

/** Two levels: floating over the map, and dialogs/popups. */
export const SHADOW = {
  none: 'none',
  raised: '0 1px 2px rgb(26 31 33 / 0.12), 0 4px 12px rgb(26 31 33 / 0.10)',
  overlay: '0 2px 4px rgb(26 31 33 / 0.14), 0 16px 40px rgb(26 31 33 / 0.22)',
} as const

/** Named layout widths, so no component needs an arbitrary value. */
export const LAYOUT = {
  /** The collapsed navigation rail: the only width the page ever reserves for it. */
  rail: '4rem',
  /** The rail expanded, as an overlay above the page (never resizes it). */
  'rail-open': '14.5rem',
  /** A rail link while expanded: the overlay less its 8px side padding. */
  'rail-item': '13.5rem',
  /** The Overview's left column (toolbar panels, selection panel, legend). */
  column: '20rem',
  /** The Overview's attention drawer, an overlay on the map's right side. */
  drawer: '21.25rem',
  /** Page content widths: forms and Alerts, card lists, tables and boards. */
  'page-narrow': '48rem',
  'page-medium': '64rem',
  'page-wide': '90rem',
  /** Tables scroll sideways below these widths. */
  'table-sm': '40rem',
  'table-md': '47.5rem',
} as const

/** Column templates for the div-based tables (Roads, Log), so no class needs an arbitrary value. */
export const GRID_COLUMNS = {
  roads: 'minmax(12rem, 2fr) 9rem minmax(10rem, 1.5fr) 9rem',
  log: '7rem minmax(0, 1.3fr) minmax(0, 1.5fr) 10rem',
  /** Alerts: the state and its form, beside the side jobs (fires, notifications). */
  workspace: 'minmax(0, 3fr) minmax(0, 2fr)',
} as const

/** Overlay motion: transform and opacity only, never layout. */
export const MOTION = {
  /** transition-property for overlays that slide and fade. */
  transition: 'transform, opacity',
  /** How far the drawer and the map controls beside it move: its width plus one 12px gap. */
  drawerShift: '22rem',
} as const

type ColorName = UiColor | `status-${StatusColor}` | 'white'

/**
 * Every foreground/background pair the components use. "text" needs 4.5:1,
 * "ui" (borders, focus rings, icons) 3:1. The contrast test checks each one,
 * and also fails if a text-/bg-/border-/ring- token appears in src without a
 * pair here, so add the pair when you add the combination.
 */
export const CONTRAST_PAIRS: { fg: ColorName; bg: ColorName; kind: 'text' | 'ui'; where: string }[] = [
  ...(['canvas', 'surface', 'sunken'] as const).flatMap((bg) => [
    { fg: 'ink' as const, bg, kind: 'text' as const, where: 'body text' },
    { fg: 'ink-muted' as const, bg, kind: 'text' as const, where: 'secondary text' },
    { fg: 'line-strong' as const, bg, kind: 'ui' as const, where: 'control borders' },
    { fg: 'accent' as const, bg, kind: 'ui' as const, where: 'focus ring, nav marker' },
    { fg: 'ink' as const, bg, kind: 'ui' as const, where: 'selected control outline' },
  ]),
  { fg: 'surface', bg: 'ink', kind: 'text', where: 'primary button' },
  { fg: 'surface', bg: 'ink-raised', kind: 'text', where: 'primary button hover' },
  // No accent-on-ink pair: the focus ring sits 2px off the control (index.css),
  // on the ground around it, so it never touches a primary button's ink.
  { fg: 'on-status', bg: 'status-blocked', kind: 'text', where: 'new-request count' },
  { fg: 'on-status', bg: 'status-help', kind: 'ui', where: 'SOS marker glyph' },
  ...(['open', 'full', 'closed', 'blocked', 'flooded', 'damaged', 'help'] as const).flatMap((s) => [
    { fg: `status-${s}` as const, bg: 'surface' as const, kind: 'text' as const, where: `${s} label` },
    { fg: `status-${s}` as const, bg: 'canvas' as const, kind: 'text' as const, where: `${s} label on canvas` },
    { fg: `status-${s}` as const, bg: `status-${s}-bg` as const, kind: 'text' as const, where: `${s} banner/tint` },
    { fg: 'ink' as const, bg: `status-${s}-bg` as const, kind: 'text' as const, where: `body text on ${s} tint` },
    { fg: 'ink-muted' as const, bg: `status-${s}-bg` as const, kind: 'text' as const, where: `meta text on ${s} tint` },
    { fg: 'on-status' as const, bg: `status-${s}` as const, kind: 'ui' as const, where: `${s} icon glyph` },
    { fg: 'surface' as const, bg: `status-${s}` as const, kind: 'ui' as const, where: `${s} icon outline` },
    { fg: `status-${s}` as const, bg: 'sunken' as const, kind: 'text' as const, where: `${s} badge on a selected or header row` },
  ]),
]

/** A token's hex in a theme. The contrast test checks every pair in both. */
export function colorValue(name: ColorName, theme: Theme = 'light'): string {
  if (name === 'white') return '#FFFFFF'
  if (name.startsWith('status-')) return (theme === 'dark' ? STATUS_COLORS_DARK : STATUS_COLORS)[name.slice(7) as StatusColor]
  return (theme === 'dark' ? UI_COLORS_DARK : UI_COLORS)[name as UiColor]
}

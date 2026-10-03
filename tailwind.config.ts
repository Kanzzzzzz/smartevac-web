import type { Config } from 'tailwindcss'
import plugin from 'tailwindcss/plugin.js'
import {
  FONT_FAMILY,
  FONT_SIZE,
  FONT_WEIGHT,
  GRID_COLUMNS,
  hexToChannels,
  LAYOUT,
  MOTION,
  RADIUS,
  SHADOW,
  SPACE,
  STATUS_COLORS,
  STATUS_COLORS_DARK,
  UI_COLORS,
  UI_COLORS_DARK,
} from './src/theme/tokens.ts'

// Colors, type, spacing, radii and shadows are REPLACED, not extended: only
// the tokens in src/theme/tokens.ts compile, so an off-system class (slate-500,
// p-2.5, rounded-lg, shadow-md, text-[11px]) produces no CSS at all.

const cssVar = (name: string) => `rgb(var(--c-${name}) / <alpha-value>)`

const colors = {
  transparent: 'transparent',
  current: 'currentColor',
  white: '#FFFFFF',
  ...Object.fromEntries(Object.keys(UI_COLORS).map((k) => [k, cssVar(k)])),
  status: Object.fromEntries(Object.keys(STATUS_COLORS).map((k) => [k, cssVar(`status-${k}`)])),
}

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    colors,
    fontFamily: FONT_FAMILY,
    fontSize: FONT_SIZE as unknown as Record<string, [string, { lineHeight: string }]>,
    fontWeight: FONT_WEIGHT,
    borderRadius: RADIUS,
    boxShadow: SHADOW,
    padding: SPACE,
    margin: { ...SPACE, auto: 'auto' },
    gap: SPACE,
    space: SPACE,
    extend: {
      width: LAYOUT,
      maxWidth: LAYOUT,
      minWidth: LAYOUT,
      gridTemplateColumns: GRID_COLUMNS,
      transitionProperty: { overlay: MOTION.transition },
      translate: { drawer: MOTION.drawerShift },
      ringColor: { DEFAULT: cssVar('accent') },
      ringOffsetColor: { DEFAULT: cssVar('surface') },
    },
  },
  plugins: [
    // The same tokens as CSS variables, for the few places outside Tailwind
    // (MapLibre popups, inline styles).
    plugin(({ addBase }) => {
      const colorVars = (ui: Record<string, string>, status: Record<string, string>) => ({
        ...Object.fromEntries(Object.entries(ui).map(([k, v]) => [`--c-${k}`, hexToChannels(v)])),
        ...Object.fromEntries(Object.entries(status).map(([k, v]) => [`--c-status-${k}`, hexToChannels(v)])),
      })
      addBase({
        ':root': {
          colorScheme: 'light',
          ...Object.fromEntries(Object.entries(UI_COLORS).map(([k, v]) => [`--c-${k}`, hexToChannels(v)])),
          ...Object.fromEntries(Object.entries(STATUS_COLORS).map(([k, v]) => [`--c-status-${k}`, hexToChannels(v)])),
          ...Object.fromEntries(Object.entries(SPACE).map(([k, v]) => [`--space-${k}`, v])),
          ...Object.fromEntries(Object.entries(RADIUS).map(([k, v]) => [`--radius-${k}`, v])),
          ...Object.fromEntries(Object.entries(SHADOW).map(([k, v]) => [`--shadow-${k}`, v])),
          '--drawer-shift': MOTION.drawerShift,
        },
        // The dark theme: set on <html> before first paint (index.html) and by useApplyTheme.
        ':root[data-theme="dark"]': { colorScheme: 'dark', ...colorVars(UI_COLORS_DARK, STATUS_COLORS_DARK) },
        // Paper is always white: printing uses the light set whatever the theme.
        '@media print': { ':root[data-theme="dark"]': { colorScheme: 'light', ...colorVars(UI_COLORS, STATUS_COLORS) } },
      })
    }),
  ],
} satisfies Config

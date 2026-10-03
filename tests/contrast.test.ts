// WCAG contrast for every token pair the interface uses: 4.5:1 for text,
// 3:1 for UI components (borders, focus rings, icons). The pairs live in
// src/theme/tokens.ts; tests/design-system.test.ts makes sure every color
// class used in src has one.
import { describe, expect, it } from 'vitest'
import { colorValue, CONTRAST_PAIRS, STATUS_COLORS, STATUS_COLORS_DARK, UI_COLORS, UI_COLORS_DARK } from '../src/theme/tokens.ts'

function rgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map((c) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** `fg` at `alpha` over `bg`, as StatusBadge draws its tint (color + "1a"). */
function blend(fg: string, alpha: number, bg: string): string {
  const f = rgb(fg)
  const b = rgb(bg)
  const mix = f.map((c, i) => Math.round(c * alpha + b[i] * (1 - alpha)))
  return `#${mix.map((c) => c.toString(16).padStart(2, '0')).join('')}`
}

const MIN = { text: 4.5, ui: 3 } as const

describe.each(['light', 'dark'] as const)('token pairs, %s theme', (theme) => {
  it.each(CONTRAST_PAIRS.map((p) => [`${p.fg} on ${p.bg} (${p.kind}: ${p.where})`, p] as const))('%s', (_, pair) => {
    const ratio = contrast(colorValue(pair.fg, theme), colorValue(pair.bg, theme))
    expect(ratio, `${pair.fg} on ${pair.bg} is ${ratio.toFixed(2)}:1 in ${theme}`).toBeGreaterThanOrEqual(MIN[pair.kind])
  })
})

describe.each([
  ['light', STATUS_COLORS, UI_COLORS],
  ['dark', STATUS_COLORS_DARK, UI_COLORS_DARK],
] as const)('StatusBadge: label on its own 10% tint, %s theme', (_theme, status, ui) => {
  // Every status color (the center, road, level and help styles all take
  // theirs from these), on every ground a badge sits on: panels, the page,
  // table headers and selected choices, and the tinted alert pill.
  const styles = Object.entries(status)
    .filter(([name]) => !name.endsWith('-bg'))
    .map(([label, color]) => ({ label, color }))
  const grounds = { surface: ui.surface, canvas: ui.canvas, sunken: ui.sunken }
  const cases = [
    ...styles.flatMap((style) => Object.entries(grounds).map(([name, ground]) => [`${style.label} on ${name}`, style.color, ground] as const)),
    // A tinted alert pill only ever carries its own level's badge.
    ['Evacuate on the evacuate tint', status.blocked, status['blocked-bg']] as const,
    ['Warning on the warning tint', status.full, status['full-bg']] as const,
  ]
  it.each(cases)('%s', (_, color, ground) => {
    const ratio = contrast(color, blend(color, 0x1a / 255, ground))
    expect(ratio, `${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(MIN.text)
  })
})

describe.each([
  ['light', UI_COLORS],
  ['dark', UI_COLORS_DARK],
] as const)('focus ring, %s theme', (_theme, ui) => {
  it('Signal is visible next to every ground it can sit on', () => {
    for (const ground of ['canvas', 'surface', 'sunken'] as const) {
      expect(contrast(ui.accent, ui[ground])).toBeGreaterThanOrEqual(MIN.ui)
    }
  })
})

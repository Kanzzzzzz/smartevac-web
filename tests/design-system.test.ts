// Keeps components on the design system (DESIGN.md): no arbitrary values,
// spacing only from the 4px scale, no raw palette colors, and every color
// token used in a class has a contrast pair in src/theme/tokens.ts.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { CONTRAST_PAIRS, SPACE, STATUS_COLORS, UI_COLORS } from '../src/theme/tokens.ts'

const SRC = path.resolve(import.meta.dirname, '../src')

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) return sourceFiles(full)
    return /\.(tsx?|css)$/.test(entry.name) && !entry.name.endsWith('database.types.ts') ? [full] : []
  })
}

/** Every class-like word in src, with the file it came from, variants (hover:, sm:) stripped. */
const classes: { file: string; raw: string; base: string }[] = sourceFiles(SRC).flatMap((file) =>
  fs
    .readFileSync(file, 'utf8')
    .split(/[\s"'`{}(),;]+/)
    .filter((word) => /^-?[a-z!][\w:./[\]%#-]*$/.test(word))
    .map((raw) => ({ file: path.relative(SRC, file), raw, base: raw.split(':').pop()!.replace(/^[-!]/, '') })),
)

const COLOR_TOKENS = new Set<string>([
  ...Object.keys(UI_COLORS),
  ...Object.keys(STATUS_COLORS).map((k) => `status-${k}`),
  'white',
])

/** Grounds that carry no text and are not a control's edge: scrims, tracks, dividers. */
const DECORATIVE = new Set(['line', 'sunken', 'surface', 'canvas', 'ink'])

describe('design system', () => {
  it('uses no arbitrary values (p-[13px], text-[11px], w-[21.5rem])', () => {
    const offenders = classes.filter((c) => /-\[[^\]]+\]$/.test(c.base)).map((c) => `${c.file}: ${c.raw}`)
    expect(offenders).toEqual([])
  })

  it('takes padding, margin and gap only from the 4px scale', () => {
    const allowed = new Set([...Object.keys(SPACE), 'auto'])
    const offenders = classes
      .map((c) => ({ ...c, m: /^(?:p|px|py|pt|pr|pb|pl|m|mx|my|mt|mr|mb|ml|gap|gap-x|gap-y|space-x|space-y)-([\w.]+)$/.exec(c.base) }))
      .filter((c) => c.m && !allowed.has(c.m[1]))
      .map((c) => `${c.file}: ${c.raw}`)
    expect(offenders).toEqual([])
  })

  it('uses no raw Tailwind palette colors', () => {
    const palette = /^(?:text|bg|border|ring|fill|stroke|divide|outline|accent)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d/
    const offenders = classes.filter((c) => palette.test(c.base)).map((c) => `${c.file}: ${c.raw}`)
    expect(offenders).toEqual([])
  })

  it('has a contrast pair for every color token a class uses', () => {
    const asText = new Set(CONTRAST_PAIRS.filter((p) => p.kind === 'text').map((p) => p.fg))
    const asFg = new Set(CONTRAST_PAIRS.map((p) => p.fg))
    const asAny = new Set(CONTRAST_PAIRS.flatMap((p) => [p.fg, p.bg]))
    const missing: string[] = []
    for (const c of classes) {
      const m = /^(text|bg|border(?:-[trblxy])?|ring|outline|fill|stroke|divide|accent)-([\w-]+?)(?:\/\d+)?$/.exec(c.base)
      if (!m || !COLOR_TOKENS.has(m[2])) continue
      const [, kind, token] = m
      const ok =
        kind === 'text' ? asText.has(token as never)
        : kind === 'bg' ? asAny.has(token as never)
        : asFg.has(token as never) || DECORATIVE.has(token)
      if (!ok) missing.push(`${c.file}: ${c.raw}`)
    }
    expect(missing).toEqual([])
  })
})

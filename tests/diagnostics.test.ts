// "Copy diagnostics" must never carry secrets (src/lib/diagnostics.ts).
import { describe, expect, it } from 'vitest'
import { diagnosticsText, hostOnly, scrub } from '../src/lib/diagnostics.ts'

const JWT = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiJ9.c2lnbmF0dXJl'

const text = diagnosticsText({
  generatedAt: new Date('2026-10-03T04:00:00Z'),
  build: '0.0.0 (built 2026-10-03T03:00:00Z)',
  supabaseUrl: `https://frlcuxagrgbuesljqkwc.supabase.co/rest/v1/?apikey=${JWT}`,
  liveConnected: true,
  lastRefresh: new Date('2026-10-03T03:59:00Z'),
  ledgerVersion: 57,
  graphVersion: 'g-2026-09-24',
  browserOnline: true,
  role: 'commander',
  // Even if a caller slipped something sensitive in, it must not come out.
  preferences: { textSize: 'large', clock: '24h', note: `contact smartevac@test.admin token=${JWT}`, mapLastView: { lng: 1, lat: 2, zoom: 3 } },
  userAgent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/154',
})

describe('diagnostics text', () => {
  it('names the host only, never the URL, its query or a key', () => {
    expect(text).toContain('Supabase host: frlcuxagrgbuesljqkwc.supabase.co')
    expect(text).not.toContain('apikey')
    expect(text).not.toContain('/rest/v1')
    expect(hostOnly('not a url')).toBe('unknown')
  })

  it('contains no tokens, keys or emails', () => {
    expect(text).not.toMatch(/eyJ[\w-]+\./)
    expect(text).not.toMatch(/[\w.+-]+@[\w-]+\.[\w-]+/)
    expect(text).not.toContain('smartevac@test.admin')
    expect(scrub('sb_secret_abc123 and sb_publishable_xyz')).toBe('[redacted key] and [redacted key]')
    expect(scrub('Authorization: Bearer abc.def')).toBe('Authorization: [redacted]')
    expect(scrub('password=hunter2 ok')).toBe('password=[redacted] ok')
  })

  it('keeps what support needs, and leaves out the saved map position', () => {
    expect(text).toContain('Ledger version: 57')
    expect(text).toContain('Graph version: g-2026-09-24')
    expect(text).toContain('Live channel: connected')
    expect(text).toContain('Role: commander')
    expect(text).toContain('textSize=large, clock=24h')
    expect(text).not.toContain('mapLastView')
  })
})

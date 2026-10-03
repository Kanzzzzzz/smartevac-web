// "Copy diagnostics" on the Settings page: plain text a person can paste into
// a support message. It is built only from the fields below (no session, no
// keys, no names or emails), and every line is scrubbed again on the way out.
// Pure and import-free (tested).

export interface DiagnosticsInfo {
  generatedAt: Date
  build: string
  /** Any URL or host; only the host is ever printed. */
  supabaseUrl: string
  liveConnected: boolean
  lastRefresh: Date | null
  ledgerVersion: number | null
  graphVersion: string | null
  browserOnline: boolean
  /** The admin role, not the name or email. */
  role: string | null
  preferences: Record<string, unknown>
  userAgent: string
}

/** "abc.supabase.co" from a URL, whatever query or credentials it carries. */
export function hostOnly(url: string): string {
  try {
    return new URL(url).host
  } catch {
    return 'unknown'
  }
}

/** Anything that looks like a token, key, email or URL credential is replaced. */
export function scrub(text: string): string {
  return text
    .replace(/eyJ[\w-]+\.[\w-]+\.[\w-]*/g, '[redacted token]')
    .replace(/\b(sb_(?:publishable|secret)_[\w-]+)/g, '[redacted key]')
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[redacted email]')
    .replace(/(authorization\s*[=:]\s*).*/gi, '$1[redacted]')
    .replace(/((?:api[-_]?key|apikey|token|secret|password)\s*[=:]\s*)\S+/gi, '$1[redacted]')
}

export function diagnosticsText(info: DiagnosticsInfo): string {
  const prefs = Object.entries(info.preferences)
    .filter(([key]) => key !== 'mapLastView')
    .map(([key, value]) => `${key}=${String(value)}`)
    .join(', ')
  const lines = [
    'SmartEvac command center diagnostics',
    `Generated: ${info.generatedAt.toISOString()}`,
    `Web build: ${info.build}`,
    `Supabase host: ${hostOnly(info.supabaseUrl)}`,
    `Live channel: ${info.liveConnected ? 'connected' : 'not connected (checking every 10 s)'}`,
    `Last refresh: ${info.lastRefresh ? info.lastRefresh.toISOString() : 'none yet'}`,
    `Ledger version: ${info.ledgerVersion ?? 'not loaded'}`,
    `Graph version: ${info.graphVersion ?? 'not loaded'}`,
    `Browser online: ${info.browserOnline ? 'yes' : 'no'}`,
    `Role: ${info.role ?? 'unknown'}`,
    `Preferences (this device): ${prefs}`,
    `Browser: ${info.userAgent}`,
  ]
  return lines.map(scrub).join('\n')
}

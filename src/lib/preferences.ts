// Per-browser preferences: one versioned record in localStorage, validated
// on every read (an invalid value falls back to its default), guarded against
// storage that throws, and kept in step across tabs through the `storage`
// event. Pure and import-free so the tests can drive it with a fake storage.
// React reads it through usePreference (usePreference.ts). Defaults are fixed
// here and never derived from the operating system or browser settings.

export const PREFERENCES_KEY = 'smartevac.preferences'
export const PREFERENCES_VERSION = 1

/** Keys used before the preference record existed; imported once, removed on reset. */
export const LEGACY_KEYS = {
  soundAlerts: 'smartevac.soundAlerts',
  attentionDrawer: 'smartevac.overview.attentionDrawer',
} as const

export interface MapViewPref {
  lng: number
  lat: number
  zoom: number
}

export interface Preferences {
  /** Light by default whatever the OS says; System follows the OS only when chosen. */
  theme: 'light' | 'dark' | 'system'
  /** Chime on arrivals (toasts and the tab-title count are always on). */
  soundAlerts: boolean
  /** Root font size: 100%, 112.5% or 125% of the browser's default. */
  textSize: 'standard' | 'large' | 'xlarge'
  /** "4 min ago" with the exact time on hover, or the exact time only. */
  timeDisplay: 'relative' | 'exact'
  clock: '12h' | '24h'
  /** Overview: show shelters outside Poblacion when the map opens. */
  showOutsideShelters: boolean
  /** The basemap, separate from the app theme: Standard, Night or Satellite. */
  mapStyle: 'standard' | 'night' | 'satellite'
  /** Overview: where the map opens. */
  mapStart: 'poblacion' | 'last'
  /** The map's last position (saved as it moves; used when mapStart is "last"). */
  mapLastView: MapViewPref | null
  /** Overview's attention drawer; null = open at 1600px or wider. */
  attentionDrawer: 'open' | 'closed' | null
}

export const DEFAULT_PREFERENCES: Preferences = {
  theme: 'light',
  soundAlerts: false,
  textSize: 'standard',
  timeDisplay: 'relative',
  clock: '12h',
  showOutsideShelters: false,
  mapStyle: 'standard',
  mapStart: 'poblacion',
  mapLastView: null,
  attentionDrawer: null,
}

const oneOf =
  <T extends string>(...values: T[]) =>
  (v: unknown): v is T =>
    typeof v === 'string' && (values as string[]).includes(v)
const isBoolean = (v: unknown): v is boolean => typeof v === 'boolean'
const inRange = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max

const VALIDATORS: { [K in keyof Preferences]: (v: unknown) => v is Preferences[K] } = {
  theme: oneOf('light', 'dark', 'system'),
  soundAlerts: isBoolean,
  textSize: oneOf('standard', 'large', 'xlarge'),
  timeDisplay: oneOf('relative', 'exact'),
  clock: oneOf('12h', '24h'),
  showOutsideShelters: isBoolean,
  mapStyle: oneOf('standard', 'night', 'satellite'),
  mapStart: oneOf('poblacion', 'last'),
  mapLastView: (v): v is MapViewPref | null => {
    if (v === null) return true
    if (typeof v !== 'object') return false
    const m = v as Record<string, unknown>
    return inRange(m.lng, -180, 180) && inRange(m.lat, -90, 90) && inRange(m.zoom, 0, 22)
  },
  attentionDrawer: (v): v is 'open' | 'closed' | null => v === null || v === 'open' || v === 'closed',
}

export function isValidPreference<K extends keyof Preferences>(key: K, value: unknown): value is Preferences[K] {
  return VALIDATORS[key](value)
}

/**
 * The stored record, validated key by key. Anything unreadable (not JSON,
 * another version, a wrong type) falls back to the default for that key.
 * With no record yet, the legacy keys are imported.
 */
export function parsePreferences(raw: string | null, readLegacy: (key: string) => string | null = () => null): Preferences {
  const result: Preferences = { ...DEFAULT_PREFERENCES }
  if (raw === null) {
    if (readLegacy(LEGACY_KEYS.soundAlerts) === 'on') result.soundAlerts = true
    const drawer = readLegacy(LEGACY_KEYS.attentionDrawer)
    if (drawer === 'open' || drawer === 'closed') result.attentionDrawer = drawer
    return result
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return result
  }
  if (typeof parsed !== 'object' || parsed === null) return result
  const record = parsed as { version?: unknown; values?: unknown }
  // Version 1 is the only one so far; a future version adds its migration here.
  if (record.version !== PREFERENCES_VERSION || typeof record.values !== 'object' || record.values === null) return result
  const values = record.values as Record<string, unknown>
  for (const key of Object.keys(DEFAULT_PREFERENCES) as (keyof Preferences)[]) {
    if (key in values && isValidPreference(key, values[key])) (result as unknown as Record<string, unknown>)[key] = values[key]
  }
  return result
}

export function serializePreferences(prefs: Preferences): string {
  return JSON.stringify({ version: PREFERENCES_VERSION, values: prefs })
}

export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

/** Where `storage` events arrive (window in the app, a stub in tests). */
export interface StorageEvents {
  addEventListener(type: 'storage', listener: (event: { key: string | null; newValue: string | null }) => void): void
}

export interface PreferenceStore {
  get<K extends keyof Preferences>(key: K): Preferences[K]
  all(): Preferences
  /** Ignores a value that does not validate. */
  set<K extends keyof Preferences>(key: K, value: Preferences[K]): void
  /** Back to the defaults, here and (through the storage event) in other tabs. */
  reset(): void
  subscribe(listener: () => void): () => void
}

export function createPreferenceStore(storage: StorageLike | null, events?: StorageEvents): PreferenceStore {
  const read = (key: string): string | null => {
    try {
      return storage?.getItem(key) ?? null
    } catch {
      return null
    }
  }
  let state = parsePreferences(read(PREFERENCES_KEY), read)
  const listeners = new Set<() => void>()
  const notify = () => {
    for (const listener of [...listeners]) listener()
  }

  // Another tab changed (or cleared) the record: adopt it.
  events?.addEventListener('storage', (event) => {
    if (event.key !== null && event.key !== PREFERENCES_KEY) return
    const next = parsePreferences(event.key === null ? null : event.newValue, read)
    if (serializePreferences(next) === serializePreferences(state)) return
    state = next
    notify()
  })

  return {
    get: (key) => state[key],
    all: () => state,
    set(key, value) {
      if (!isValidPreference(key, value) || state[key] === value) return
      state = { ...state, [key]: value }
      try {
        storage?.setItem(PREFERENCES_KEY, serializePreferences(state))
      } catch {
        // Storage full or blocked: the choice still holds for this tab.
      }
      notify()
    },
    reset() {
      state = { ...DEFAULT_PREFERENCES }
      try {
        storage?.removeItem(PREFERENCES_KEY)
        for (const key of Object.values(LEGACY_KEYS)) storage?.removeItem(key)
      } catch {
        // Nothing stored to remove.
      }
      notify()
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
  }
}

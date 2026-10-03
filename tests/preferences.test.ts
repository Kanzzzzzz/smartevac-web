// The preference store behind usePreference (src/lib/preferences.ts).
import { describe, expect, it, vi } from 'vitest'
import {
  createPreferenceStore,
  DEFAULT_PREFERENCES,
  LEGACY_KEYS,
  parsePreferences,
  PREFERENCES_KEY,
  serializePreferences,
  type StorageEvents,
  type StorageLike,
} from '../src/lib/preferences.ts'

function memoryStorage(initial: Record<string, string> = {}): StorageLike & { data: Record<string, string> } {
  const data = { ...initial }
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => void (data[k] = v),
    removeItem: (k) => void delete data[k],
  }
}

function eventHub(): StorageEvents & { emit: (key: string | null, newValue: string | null) => void } {
  const listeners: ((e: { key: string | null; newValue: string | null }) => void)[] = []
  return {
    addEventListener: (_type, l) => void listeners.push(l),
    emit: (key, newValue) => listeners.forEach((l) => l({ key, newValue })),
  }
}

const record = (values: Record<string, unknown>, version = 1) => JSON.stringify({ version, values })

describe('reading preferences', () => {
  it('uses the defaults with nothing stored', () => {
    expect(parsePreferences(null)).toEqual(DEFAULT_PREFERENCES)
  })

  it('falls back to the default for each invalid value, keeping the valid ones', () => {
    const prefs = parsePreferences(record({ textSize: 'huge', clock: '24h', soundAlerts: 'yes', mapLastView: { lng: 999, lat: 0, zoom: 3 } }))
    expect(prefs.textSize).toBe('standard')
    expect(prefs.soundAlerts).toBe(false)
    expect(prefs.mapLastView).toBeNull()
    expect(prefs.clock).toBe('24h')
  })

  it('ignores a record that is not JSON or has another schema version', () => {
    expect(parsePreferences('{not json')).toEqual(DEFAULT_PREFERENCES)
    expect(parsePreferences(record({ clock: '24h' }, 2))).toEqual(DEFAULT_PREFERENCES)
  })

  it('imports the keys used before the record existed', () => {
    const legacy: Record<string, string> = { [LEGACY_KEYS.soundAlerts]: 'on', [LEGACY_KEYS.attentionDrawer]: 'closed' }
    const prefs = parsePreferences(null, (k) => legacy[k] ?? null)
    expect(prefs.soundAlerts).toBe(true)
    expect(prefs.attentionDrawer).toBe('closed')
  })

  it('survives storage that throws', () => {
    const broken: StorageLike = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
      removeItem: () => {
        throw new Error('blocked')
      },
    }
    const store = createPreferenceStore(broken)
    expect(store.all()).toEqual(DEFAULT_PREFERENCES)
    expect(() => store.set('clock', '24h')).not.toThrow()
    expect(store.get('clock')).toBe('24h')
    expect(() => store.reset()).not.toThrow()
  })
})

describe('the store', () => {
  it('saves a valid value as a versioned record and ignores an invalid one', () => {
    const storage = memoryStorage()
    const store = createPreferenceStore(storage)
    store.set('textSize', 'xlarge')
    store.set('clock', 'sundial' as never)
    expect(JSON.parse(storage.data[PREFERENCES_KEY])).toEqual({ version: 1, values: { ...DEFAULT_PREFERENCES, textSize: 'xlarge' } })
    expect(store.get('clock')).toBe('12h')
  })

  it('resets to the defaults, removes what was stored, and tells subscribers', () => {
    const storage = memoryStorage({ [LEGACY_KEYS.soundAlerts]: 'on' })
    const store = createPreferenceStore(storage)
    store.set('timeDisplay', 'exact')
    const listener = vi.fn()
    store.subscribe(listener)
    store.reset()
    expect(store.all()).toEqual(DEFAULT_PREFERENCES)
    expect(storage.data).toEqual({})
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('follows changes made in another tab, and a reset there', () => {
    const events = eventHub()
    const store = createPreferenceStore(memoryStorage(), events)
    const listener = vi.fn()
    store.subscribe(listener)

    events.emit(PREFERENCES_KEY, serializePreferences({ ...DEFAULT_PREFERENCES, textSize: 'large' }))
    expect(store.get('textSize')).toBe('large')
    expect(listener).toHaveBeenCalledTimes(1)

    // Unrelated keys and identical values change nothing.
    events.emit('something.else', 'x')
    events.emit(PREFERENCES_KEY, serializePreferences({ ...DEFAULT_PREFERENCES, textSize: 'large' }))
    expect(listener).toHaveBeenCalledTimes(1)

    // The other tab reset (record removed) or cleared all storage.
    events.emit(PREFERENCES_KEY, null)
    expect(store.get('textSize')).toBe('standard')
    expect(listener).toHaveBeenCalledTimes(2)
  })

  it('validates values arriving from another tab too', () => {
    const events = eventHub()
    const store = createPreferenceStore(memoryStorage(), events)
    events.emit(PREFERENCES_KEY, record({ clock: 'sundial', timeDisplay: 'exact' }))
    expect(store.get('clock')).toBe('12h')
    expect(store.get('timeDisplay')).toBe('exact')
  })
})

import { useCallback, useSyncExternalStore } from 'react'
import { createPreferenceStore, DEFAULT_PREFERENCES, type Preferences, type StorageLike } from './preferences'

function browserStorage(): StorageLike | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

/** The one preference store for this tab. Code outside React reads it with preferenceStore.get(). */
export const preferenceStore = createPreferenceStore(browserStorage(), window)

/** A preference and its setter; re-renders when it changes here or in another tab. */
export function usePreference<K extends keyof Preferences>(key: K): [Preferences[K], (value: Preferences[K]) => void] {
  const value = useSyncExternalStore(
    preferenceStore.subscribe,
    () => preferenceStore.get(key),
    () => DEFAULT_PREFERENCES[key],
  )
  const set = useCallback((next: Preferences[K]) => preferenceStore.set(key, next), [key])
  return [value, set]
}

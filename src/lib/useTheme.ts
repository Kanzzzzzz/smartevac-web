import { useEffect, useSyncExternalStore } from 'react'
import type { Theme } from '../theme/tokens'
import { usePreference } from './usePreference'

const DARK_QUERY = '(prefers-color-scheme: dark)'

function useSystemDark(enabled: boolean): boolean {
  return useSyncExternalStore(
    (onChange) => {
      if (!enabled) return () => {}
      const query = window.matchMedia(DARK_QUERY)
      query.addEventListener('change', onChange)
      return () => query.removeEventListener('change', onChange)
    },
    () => enabled && window.matchMedia(DARK_QUERY).matches,
    () => false,
  )
}

/** The theme in use: the Appearance preference, with System following the OS only when chosen. */
export function useResolvedTheme(): Theme {
  const [appearance] = usePreference('theme')
  const systemDark = useSystemDark(appearance === 'system')
  return appearance === 'dark' || (appearance === 'system' && systemDark) ? 'dark' : 'light'
}

/**
 * Keeps <html data-theme> in step after the first paint (index.html sets it
 * before React loads, so there is no flash), including System following the
 * OS live and changes made in another tab.
 */
export function useApplyTheme(): void {
  const theme = useResolvedTheme()
  useEffect(() => {
    if (theme === 'dark') document.documentElement.dataset.theme = 'dark'
    else delete document.documentElement.dataset.theme
  }, [theme])
}

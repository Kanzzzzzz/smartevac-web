import { useEffect } from 'react'
import type { Preferences } from './preferences'
import { usePreference } from './usePreference'

/** Root font size per Text size choice. Standard sets nothing, so the browser's own default stands. */
export const TEXT_SCALE: Record<Preferences['textSize'], string> = { standard: '', large: '112.5%', xlarge: '125%' }

/** Applies the Text size preference to the root element: every rem-based size (type, spacing, layout) scales with it. */
export function useApplyTextSize(): void {
  const [size] = usePreference('textSize')
  useEffect(() => {
    document.documentElement.style.fontSize = TEXT_SCALE[size]
  }, [size])
}

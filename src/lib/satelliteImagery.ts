import { esriImagerySource, ESRI_IMAGERY_URL, SATELLITE_SOURCE } from '../theme/mapStyles'

export type ImageryProvider = 'esri' | 'sentinel'

/** Whether an ArcGIS key is configured (VITE_ARCGIS_API_KEY in .env.local). Says nothing about its validity. */
export function hasArcgisKey(): boolean {
  return Boolean(import.meta.env.VITE_ARCGIS_API_KEY)
}

/**
 * The imagery for the Satellite map: Esri World Imagery when the ArcGIS key
 * is set and the service accepts it (checked once, with the service's
 * metadata, which also carries the credits to show), otherwise EOX
 * Sentinel-2 cloudless (10 m, no key). The key is never logged.
 */
export async function satelliteImagery(): Promise<{ provider: ImageryProvider; source: Record<string, unknown> }> {
  const key = import.meta.env.VITE_ARCGIS_API_KEY
  if (!key) return { provider: 'sentinel', source: SATELLITE_SOURCE }
  try {
    const res = await fetch(`${ESRI_IMAGERY_URL}?f=json&token=${encodeURIComponent(key)}`)
    const meta = (await res.json()) as { error?: { code?: number }; copyrightText?: string }
    if (!res.ok || meta.error) throw new Error(`ArcGIS refused the key (${meta.error?.code ?? res.status})`)
    return { provider: 'esri', source: esriImagerySource(key, meta.copyrightText ?? '') }
  } catch (err) {
    console.warn('Satellite: Esri World Imagery unavailable, using Sentinel-2 instead.', err instanceof Error ? err.message : err)
    return { provider: 'sentinel', source: SATELLITE_SOURCE }
  }
}

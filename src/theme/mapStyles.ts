// The basemap styles: Standard (OpenFreeMap Liberty), Night (Liberty
// recolored into a blue night palette in the manner of Google Maps' dark
// map, with every label Liberty has, barangay names included) and Satellite
// (Esri World Imagery with an ArcGIS key, else EOX Sentinel-2 cloudless,
// with Liberty's place and road names on top). The map style is its own preference, separate from the app theme.
// Pure and import-free (tested); MapView fetches Liberty and applies these.

export type MapStyleName = 'standard' | 'night' | 'satellite'

export const LIBERTY_URL = 'https://tiles.openfreemap.org/styles/liberty'

/**
 * EOX Sentinel-2 cloudless 2025: free for non-commercial use with this
 * attribution, no key (https://cloudless.eox.at/license-non-commercial).
 * 10 m imagery: rooftops and fields at Poblacion's zoom, not street detail.
 */
export const SATELLITE_SOURCE = {
  type: 'raster',
  tiles: ['https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2025_3857/default/GoogleMapsCompatible/{z}/{y}/{x}.jpg'],
  tileSize: 256,
  maxzoom: 17,
  attribution:
    '<a href="https://s2maps.eu" target="_blank" rel="noopener">Sentinel-2 cloudless - https://s2maps.eu</a> by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2025)',
} as const

/** Esri World Imagery through ArcGIS Location Platform (needs an API key). */
export const ESRI_IMAGERY_URL = 'https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer'

/**
 * Esri World Imagery as a raster source: sub-metre imagery over Janiuay, so
 * roofs and streets stay sharp to zoom 19. `credits` is the service's own
 * copyrightText; Esri also requires "Powered by Esri".
 */
export function esriImagerySource(token: string, credits: string) {
  return {
    type: 'raster',
    tiles: [`${ESRI_IMAGERY_URL}/tile/{z}/{y}/{x}?token=${encodeURIComponent(token)}`],
    tileSize: 256,
    maxzoom: 19,
    attribution: `Powered by <a href="https://www.esri.com" target="_blank" rel="noopener">Esri</a> | ${credits || 'Source: Esri and the GIS User Community'}`,
  } as const
}

/** Night palette: blue-grey land, navy water, lighter roads, light labels with dark halos. */
export const NIGHT = {
  land: '#1d2a3a',
  water: '#0f1d33',
  park: '#1c3433',
  landuse: '#223146',
  building: '#2b3b53',
  roadMinor: '#35445a',
  roadMajor: '#48596f',
  roadMotorway: '#5b6e8a',
  casing: '#131b26',
  rail: '#3e4d64',
  boundary: '#7486a0',
  placeText: '#eef3f9',
  placeHalo: '#111924',
  roadText: '#b0bccb',
  waterText: '#7ea4d6',
  poiText: '#a8b6c8',
} as const

export interface LayerJson {
  id: string
  type: string
  source?: string
  'source-layer'?: string
  paint?: Record<string, unknown>
  layout?: Record<string, unknown>
  [key: string]: unknown
}

export interface StyleJson {
  version: number
  sources: Record<string, unknown>
  layers: LayerJson[]
  [key: string]: unknown
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function fillColor(layer: LayerJson): string {
  switch (layer['source-layer']) {
    case 'water':
      return NIGHT.water
    case 'park':
      return NIGHT.park
    case 'landcover':
      return /wood|grass|wetland/.test(layer.id) ? NIGHT.park : NIGHT.landuse
    case 'building':
      return NIGHT.building
    case 'transportation':
      return NIGHT.roadMinor
    default:
      return NIGHT.landuse
  }
}

function lineColor(layer: LayerJson): string {
  const id = layer.id
  switch (layer['source-layer']) {
    case 'transportation':
      if (id.includes('casing')) return NIGHT.casing
      if (/rail|transit/.test(id)) return NIGHT.rail
      if (id.includes('motorway')) return NIGHT.roadMotorway
      if (/trunk|primary|secondary|tertiary/.test(id)) return NIGHT.roadMajor
      return NIGHT.roadMinor
    case 'waterway':
      return NIGHT.water
    case 'boundary':
      return NIGHT.boundary
    case 'park':
      return NIGHT.park
    default:
      return NIGHT.roadMinor
  }
}

function labelColors(layer: LayerJson): { text: string; halo: string; width: number } | null {
  switch (layer['source-layer']) {
    case 'place':
      // Barangays (neighbourhood, suburb, village) and towns: the brightest text on the map.
      return { text: NIGHT.placeText, halo: NIGHT.placeHalo, width: 2 }
    case 'transportation_name':
      return layer.id.includes('shield') ? null : { text: NIGHT.roadText, halo: NIGHT.casing, width: 1.5 }
    case 'water_name':
    case 'waterway':
      return { text: NIGHT.waterText, halo: NIGHT.water, width: 1.5 }
    case 'poi':
    case 'aerodrome_label':
      return { text: NIGHT.poiText, halo: NIGHT.land, width: 1.5 }
    default:
      return null
  }
}

/** Liberty, recolored for night. Every layer and label is kept; only colors change. */
export function nightStyle(liberty: StyleJson): StyleJson {
  const style = clone(liberty)
  style.name = 'SmartEvac Night'
  for (const layer of style.layers) {
    const paint = (layer.paint ??= {})
    switch (layer.type) {
      case 'background':
        paint['background-color'] = NIGHT.land
        break
      case 'raster':
        paint['raster-opacity'] = 0.12
        break
      case 'fill': {
        const color = fillColor(layer)
        delete paint['fill-pattern']
        paint['fill-color'] = color
        if ('fill-outline-color' in paint) paint['fill-outline-color'] = color
        break
      }
      case 'fill-extrusion':
        paint['fill-extrusion-color'] = NIGHT.building
        paint['fill-extrusion-opacity'] = 0.6
        break
      case 'line':
        delete paint['line-pattern']
        paint['line-color'] = lineColor(layer)
        break
      case 'symbol': {
        const colors = labelColors(layer)
        if (colors && layer.layout?.['text-field'] !== undefined) {
          paint['text-color'] = colors.text
          paint['text-halo-color'] = colors.halo
          paint['text-halo-width'] = colors.width
          paint['text-halo-blur'] = 0
        }
        if (layer['source-layer'] === 'poi' || layer.id.startsWith('road_one_way')) paint['icon-opacity'] = 0.75
        break
      }
    }
  }
  return style
}

/** Liberty's labels that stay on the satellite map. */
const SATELLITE_LABELS = new Set(['place', 'transportation_name', 'water_name', 'waterway'])

/** Satellite imagery (Esri with a key, else Sentinel-2) with Liberty's place, road and water names in white over a dark halo. */
export function satelliteStyle(liberty: StyleJson, imagery: Record<string, unknown> = SATELLITE_SOURCE): StyleJson {
  const style = clone(liberty)
  style.name = 'SmartEvac Satellite'
  style.sources = { openmaptiles: liberty.sources.openmaptiles, satellite: imagery }
  const labels = style.layers
    .filter((l) => l.type === 'symbol' && SATELLITE_LABELS.has(l['source-layer'] ?? '') && !l.id.includes('shield') && l.layout?.['text-field'] !== undefined)
    .map((l) => ({
      ...l,
      paint: { ...l.paint, 'text-color': '#ffffff', 'text-halo-color': 'rgba(0, 0, 0, 0.85)', 'text-halo-width': l['source-layer'] === 'place' ? 2 : 1.6, 'text-halo-blur': 0 },
    }))
  style.layers = [
    { id: 'background', type: 'background', paint: { 'background-color': '#0b0f14' } },
    { id: 'satellite', type: 'raster', source: 'satellite' },
    ...labels,
  ]
  return style
}

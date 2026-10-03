import { NIGHT, type MapStyleName } from './mapStyles'
import { MAP_COLORS, MAP_COLORS_DARK, STATUS_COLORS, STATUS_COLORS_DARK, UI_COLORS, UI_COLORS_DARK } from './tokens'

/**
 * Our own layers' colors (roads by status, shelters, fire, SOS) for each
 * basemap. They are recolored to suit the basemap, never dimmed, and keep
 * their shapes and glyphs. Follows the Map style preference, not the theme.
 */
export interface MapPalette {
  /** A status style's color (named by its light hex) on this basemap. */
  status: (hex: string) => string
  openRoad: string
  selectedRoad: string
  text: string
  halo: string
  /** Glyphs on an icon's fill, and the icon's outline. */
  onStatus: string
  outline: string
}

const KEY_BY_HEX = new Map(Object.entries(STATUS_COLORS).map(([key, hex]) => [hex.toLowerCase(), key as keyof typeof STATUS_COLORS]))
const bright = (hex: string) => {
  const key = KEY_BY_HEX.get(hex.toLowerCase())
  return key ? STATUS_COLORS_DARK[key] : hex
}

export function mapPalette(style: MapStyleName): MapPalette {
  switch (style) {
    case 'night':
      // Light status variants on the blue-grey night map.
      return {
        status: bright,
        openRoad: MAP_COLORS_DARK.openRoad,
        selectedRoad: MAP_COLORS.selectedRoad,
        text: UI_COLORS_DARK.ink,
        halo: NIGHT.placeHalo,
        onStatus: UI_COLORS_DARK['on-status'],
        outline: NIGHT.placeHalo,
      }
    case 'satellite':
      // Bright colors with dark outlines and halos read best over imagery.
      return {
        status: bright,
        openRoad: '#F1F5F9',
        selectedRoad: MAP_COLORS.selectedRoad,
        text: '#FFFFFF',
        halo: '#0B0F14',
        onStatus: UI_COLORS_DARK['on-status'],
        outline: '#0B0F14',
      }
    default:
      return {
        status: (hex) => hex,
        openRoad: MAP_COLORS.openRoad,
        selectedRoad: MAP_COLORS.selectedRoad,
        text: UI_COLORS.ink,
        halo: MAP_COLORS.halo,
        onStatus: '#FFFFFF',
        outline: '#FFFFFF',
      }
  }
}

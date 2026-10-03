// The Night and Satellite basemaps built from Liberty (src/theme/mapStyles.ts).
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { esriImagerySource, NIGHT, nightStyle, SATELLITE_SOURCE, satelliteStyle, type StyleJson } from '../src/theme/mapStyles.ts'

// A small Liberty-shaped style: one layer of each kind the transforms handle.
const liberty: StyleJson = {
  version: 8,
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: { openmaptiles: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' }, ne2_shaded: { type: 'raster' } },
  layers: [
    { id: 'background', type: 'background', paint: { 'background-color': '#f8f4f0' } },
    { id: 'natural_earth', type: 'raster', source: 'ne2_shaded' },
    { id: 'water', type: 'fill', 'source-layer': 'water', paint: { 'fill-color': '#9ec7e8' } },
    { id: 'landcover_wetland', type: 'fill', 'source-layer': 'landcover', paint: { 'fill-pattern': 'wetland_bg' } },
    { id: 'building-3d', type: 'fill-extrusion', 'source-layer': 'building', paint: { 'fill-extrusion-color': '#e0dbd5' } },
    { id: 'road_minor_casing', type: 'line', 'source-layer': 'transportation', paint: { 'line-color': '#cfcdca' } },
    { id: 'road_trunk_primary', type: 'line', 'source-layer': 'transportation', paint: { 'line-color': ['match', ['get', 'class'], 'trunk', '#fff', '#eee'] } },
    { id: 'label_other', type: 'symbol', 'source-layer': 'place', layout: { 'text-field': '{name}' }, paint: { 'text-color': '#333', 'text-halo-color': '#fff', 'text-halo-blur': 1 } },
    { id: 'highway-name-minor', type: 'symbol', 'source-layer': 'transportation_name', layout: { 'text-field': '{name}' } },
    { id: 'highway-shield-non-us', type: 'symbol', 'source-layer': 'transportation_name', layout: { 'text-field': '{ref}', 'icon-image': 'road' } },
    { id: 'poi_r20', type: 'symbol', 'source-layer': 'poi', layout: { 'text-field': '{name}', 'icon-image': 'x' } },
  ],
}

const layer = (style: StyleJson, id: string) => style.layers.find((l) => l.id === id)!

describe('night style', () => {
  const night = nightStyle(liberty)

  it('keeps every layer, label and source, changing only colors', () => {
    expect(night.layers.map((l) => l.id)).toEqual(liberty.layers.map((l) => l.id))
    expect(night.sources).toEqual(liberty.sources)
    expect(night.glyphs).toBe(liberty.glyphs)
    expect(liberty.layers[0].paint!['background-color']).toBe('#f8f4f0') // the input is not modified
  })

  it('is blue-grey land and navy water, not black', () => {
    expect(layer(night, 'background').paint!['background-color']).toBe(NIGHT.land)
    expect(layer(night, 'water').paint!['fill-color']).toBe(NIGHT.water)
    expect(layer(night, 'landcover_wetland').paint).toEqual({ 'fill-color': NIGHT.park })
    expect(layer(night, 'road_trunk_primary').paint!['line-color']).toBe(NIGHT.roadMajor)
    expect(layer(night, 'road_minor_casing').paint!['line-color']).toBe(NIGHT.casing)
  })

  it('makes barangay and place names the brightest text, on a dark halo', () => {
    expect(layer(night, 'label_other').paint).toMatchObject({ 'text-color': NIGHT.placeText, 'text-halo-color': NIGHT.placeHalo, 'text-halo-width': 2, 'text-halo-blur': 0 })
    expect(layer(night, 'highway-name-minor').paint!['text-color']).toBe(NIGHT.roadText)
    // Shields keep their own artwork.
    expect(layer(night, 'highway-shield-non-us').paint?.['text-color']).toBeUndefined()
  })
})

describe('satellite style', () => {
  const sat = satelliteStyle(liberty)

  it('is the imagery under Liberty’s place and road names only', () => {
    expect(sat.layers.map((l) => l.id)).toEqual(['background', 'satellite', 'label_other', 'highway-name-minor'])
    expect(sat.sources.satellite).toBe(SATELLITE_SOURCE)
    expect(Object.keys(sat.sources)).toEqual(['openmaptiles', 'satellite'])
  })

  it('carries the EOX attribution and draws names white on a dark halo', () => {
    expect(SATELLITE_SOURCE.attribution).toContain('EOX IT Services GmbH')
    expect(SATELLITE_SOURCE.tiles[0]).not.toMatch(/key|token/i)
    expect(layer(sat, 'label_other').paint).toMatchObject({ 'text-color': '#ffffff', 'text-halo-width': 2 })
  })
})

describe('Esri imagery', () => {
  const esri = esriImagerySource('TEST-KEY/+=', 'Source: Esri, Vantor, and the GIS User Community')

  it('uses the key as a URL-encoded token and goes to zoom 19', () => {
    expect(esri.tiles[0]).toBe('https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}?token=TEST-KEY%2F%2B%3D')
    expect(esri.maxzoom).toBe(19)
  })

  it('credits Esri as its terms require, with the service’s own source line', () => {
    expect(esri.attribution).toContain('Powered by')
    expect(esri.attribution).toContain('Esri</a>')
    expect(esri.attribution).toContain('Source: Esri, Vantor, and the GIS User Community')
  })

  it('replaces Sentinel-2 in the satellite style when given', () => {
    expect(satelliteStyle(liberty, esri).sources.satellite).toBe(esri)
  })

  it('never has a real ArcGIS key written into the source (it belongs in .env.local)', () => {
    const files = (dir: string): string[] =>
      fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)]))
    const leaks = files(path.resolve(import.meta.dirname, '../src')).filter((f) => /AAPT[\w.-]{40,}/.test(fs.readFileSync(f, 'utf8')))
    expect(leaks).toEqual([])
  })
})

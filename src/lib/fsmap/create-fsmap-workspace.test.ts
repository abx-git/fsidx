import { describe, expect, it } from 'vitest'
import {
  defaultMapConfigJsonText,
  defaultEmptyFeatureCollectionText,
} from './create-fsmap-workspace'
import { mapConfigPathForScope } from './fsmap-paths'

describe('create-fsmap-workspace', () => {
  it('mapConfigPathForScope', () => {
    expect(mapConfigPathForScope('')).toBe('_map/map.config.json')
    expect(mapConfigPathForScope('flugplatz')).toBe('flugplatz/_map/map.config.json')
  })

  it('defaultMapConfigJsonText Simple', () => {
    const json = JSON.parse(defaultMapConfigJsonText({ title: 'Test', crs: 'Simple' }))
    expect(json.crs).toBe('Simple')
    expect(json.layers[0].file).toBe('layers/objekte.geojson')
  })

  it('empty GeoJSON', () => {
    const fc = JSON.parse(defaultEmptyFeatureCollectionText())
    expect(fc.type).toBe('FeatureCollection')
    expect(fc.features).toEqual([])
  })
})
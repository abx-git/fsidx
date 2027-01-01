import { describe, expect, it } from 'vitest'
import { defaultSidecarJsonText } from './create-fsmap-workspace'
import { gpkgPathInScope, sidecarPathInScope } from './fsmap-paths'

describe('create-fsmap-workspace', () => {
  it('sidecar paths', () => {
    expect(sidecarPathInScope('')).toBe('lageplan.fsmap.json')
    expect(sidecarPathInScope('flugplatz')).toBe('flugplatz/flugplatz.fsmap.json')
    expect(gpkgPathInScope('flugplatz', 'lageplan.gpkg')).toBe('flugplatz/lageplan.gpkg')
  })

  it('defaultSidecarJsonText v2', () => {
    const json = JSON.parse(
      defaultSidecarJsonText({
        title: 'Test',
        crs: 'EPSG3857',
        basemap: 'osm',
        localTiles: true,
        gpkgBasename: 'lageplan.gpkg',
      }),
    )
    expect(json.version).toBe(2)
    expect(json.layers[0].table).toBe('objekte')
    expect(json.localTiles).toBe(true)
    expect(json.tilesDir).toBe('tiles')
  })
})
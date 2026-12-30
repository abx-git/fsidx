import type { RawFileRow } from '../build-manifest'
import type { FileSourceStore } from '../file-sources'
import { writeTextToStore } from '../file-sources'
import { createDirectoryInScope } from '../create-workspace'
import {
  FSMAP_MAP_DIR_DEFAULT,
  fsmapRootFromMapConfigPath,
  mapConfigPathForScope,
} from './fsmap-paths'
import type { FsmapBasemapChoice } from './fsmap-basemap-options'

export type FsmapCrsChoice = 'Simple' | 'EPSG3857'

export function defaultEmptyFeatureCollectionText(): string {
  return `${JSON.stringify({ type: 'FeatureCollection', features: [] }, null, 2)}\n`
}

export function defaultMapConfigJsonText(options: {
  title: string
  crs: FsmapCrsChoice
  basemap: FsmapBasemapChoice
  localTiles: boolean
}): string {
  const title = options.title.trim() || 'Neuer Lageplan'
  const simple = options.crs === 'Simple'
  const doc = {
    version: 1,
    title,
    crs: options.crs,
    basemap: simple ? 'none' : options.basemap,
    localTiles: options.localTiles,
    center: simple ? [0, 0] : [53.6, 10.0],
    initialZoom: simple ? 0 : 17,
    minZoom: simple ? -2 : 2,
    maxNativeZoom: simple ? 4 : 19,
    maxZoom: simple ? 8 : 25,
    tileFormat: 'png',
    layers: [
      {
        id: 'objekte',
        label: 'Objekte',
        file: 'layers/objekte.geojson',
        type: 'polygon',
        visible: true,
      },
    ],
  }
  return `${JSON.stringify(doc, null, 2)}\n`
}

/** Legt `_map/`, `layers/`, optional `tiles/`, `map.config.json` und eine leere GeoJSON-Ebene an. */
export async function createFsmapWorkspaceAtScope(
  store: FileSourceStore,
  scopePath: string,
  options: {
    title: string
    crs: FsmapCrsChoice
    basemap: FsmapBasemapChoice
    localTiles: boolean
    mapDir?: string
  },
): Promise<{ rows: RawFileRow[]; fsmapRoot: string; mapConfigPath: string }> {
  const mapDir = (options.mapDir ?? FSMAP_MAP_DIR_DEFAULT).replace(/^\/+|\/+$/g, '')
  const normScope = scopePath.replace(/\\/g, '/').replace(/^\/+/, '').replace(/\/+$/, '')
  const mapConfigPath = mapConfigPathForScope(normScope, mapDir)
  const fsmapRoot = fsmapRootFromMapConfigPath(mapConfigPath)
  const mapBase = fsmapRoot ? `${fsmapRoot}/${mapDir}` : mapDir

  const rows: RawFileRow[] = []

  const { row: mapDirRow } = await createDirectoryInScope(store, normScope, mapDir)
  rows.push(mapDirRow)
  const { row: layersDirRow } = await createDirectoryInScope(store, mapBase, 'layers')
  rows.push(layersDirRow)
  if (options.localTiles) {
    const { row: tilesDirRow } = await createDirectoryInScope(store, mapBase, 'tiles')
    rows.push(tilesDirRow)
  }

  const configText = defaultMapConfigJsonText({
    title: options.title,
    crs: options.crs,
    basemap: options.basemap,
    localTiles: options.localTiles,
  })
  await writeTextToStore(store, mapConfigPath, configText)
  rows.push({
    relativePath: mapConfigPath,
    name: 'map.config.json',
    kind: 'file',
    size: new Blob([configText]).size,
    lastModified: Date.now(),
  })

  const layerPath = `${mapBase}/layers/objekte.geojson`
  const geoText = defaultEmptyFeatureCollectionText()
  await writeTextToStore(store, layerPath, geoText)
  rows.push({
    relativePath: layerPath,
    name: 'objekte.geojson',
    kind: 'file',
    size: new Blob([geoText]).size,
    lastModified: Date.now(),
  })

  return { rows, fsmapRoot, mapConfigPath }
}
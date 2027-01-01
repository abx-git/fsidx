import type { RawFileRow } from '../build-manifest'
import type { FileSourceStore } from '../file-sources'
import { writeTextToStore, writeBlobToStore } from '../file-sources'
import { createDirectoryInScope } from '../create-workspace'
import type { FsmapBasemapChoice } from './fsmap-basemap-options'
import { gpkgPathInScope, sidecarPathInScope } from './fsmap-paths'

export type FsmapCrsChoice = 'Simple' | 'EPSG3857'

const EMPTY_GPKG_URL = `${import.meta.env.BASE_URL}fsmap-empty.gpkg`

export function defaultSidecarJsonText(options: {
  title: string
  crs: FsmapCrsChoice
  basemap: FsmapBasemapChoice
  localTiles: boolean
  gpkgBasename: string
}): string {
  const title = options.title.trim() || 'Neuer Lageplan'
  const simple = options.crs === 'Simple'
  const doc = {
    version: 2,
    title,
    crs: options.crs,
    basemap: simple ? 'none' : options.basemap,
    localTiles: options.localTiles,
    ...(options.localTiles ? { tilesDir: 'tiles' } : {}),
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
        table: 'objekte',
        type: 'polygon',
        visible: true,
      },
    ],
  }
  return `${JSON.stringify(doc, null, 2)}\n`
}

/** Legt `lageplan.gpkg`, `lageplan.fsmap.json` und optional `tiles/` im Scope an. */
export async function createFsmapWorkspaceAtScope(
  store: FileSourceStore,
  scopePath: string,
  options: {
    title: string
    crs: FsmapCrsChoice
    basemap: FsmapBasemapChoice
    localTiles: boolean
    gpkgBasename?: string
  },
): Promise<{ rows: RawFileRow[]; projectDir: string; gpkgPath: string; sidecarPath: string }> {
  const normScope = scopePath.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '')
  const gpkgBasename = options.gpkgBasename ?? 'lageplan.gpkg'
  const gpkgPath = gpkgPathInScope(normScope, gpkgBasename)
  const sidecarPath = sidecarPathInScope(normScope, gpkgBasename)
  const projectDir = normScope

  const rows: RawFileRow[] = []

  if (options.localTiles) {
    const { row: tilesDirRow } = await createDirectoryInScope(store, normScope, 'tiles')
    rows.push(tilesDirRow)
  }

  const emptyResp = await fetch(EMPTY_GPKG_URL)
  if (!emptyResp.ok) throw new Error('Vorlage fsmap-empty.gpkg konnte nicht geladen werden.')
  const emptyBlob = await emptyResp.blob()
  await writeBlobToStore(store, gpkgPath, emptyBlob)
  rows.push({
    relativePath: gpkgPath,
    name: gpkgBasename,
    kind: 'file',
    size: emptyBlob.size,
    lastModified: Date.now(),
  })

  const configText = defaultSidecarJsonText({
    title: options.title,
    crs: options.crs,
    basemap: options.basemap,
    localTiles: options.localTiles,
    gpkgBasename,
  })
  await writeTextToStore(store, sidecarPath, configText)
  rows.push({
    relativePath: sidecarPath,
    name: sidecarPath.split('/').pop() ?? 'lageplan.fsmap.json',
    kind: 'file',
    size: new Blob([configText]).size,
    lastModified: Date.now(),
  })

  return { rows, projectDir, gpkgPath, sidecarPath }
}
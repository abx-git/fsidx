import type { RawFileRow } from '../build-manifest'
import type { FileSourceStore } from '../file-sources'
import { writeTextToStore } from '../file-sources'
import { DARKMARK_MARKER_FILENAME, DARKMARK_FORMAT } from './marker'
import { darkmarkRootFromMarkerPath } from './darkmark-paths'

export function projectMarkerPathForScope(scopePath: string): string {
  const norm = scopePath.replace(/\\/g, '/').replace(/^\/+/, '').replace(/\/+$/, '')
  return norm ? `${norm}/${DARKMARK_MARKER_FILENAME}` : DARKMARK_MARKER_FILENAME
}

export function defaultDarkmarkMarkerText(): string {
  return `${JSON.stringify({ format: DARKMARK_FORMAT, version: 1, title: 'Darkmark' }, null, 2)}\n`
}

export async function createDarkmarkWorkspaceAtScope(
  store: FileSourceStore,
  scopePath: string,
): Promise<{ rows: RawFileRow[]; darkmarkRoot: string; markerPath: string }> {
  const markerPath = projectMarkerPathForScope(scopePath)
  const json = defaultDarkmarkMarkerText()
  await writeTextToStore(store, markerPath, json)
  const darkmarkRoot = darkmarkRootFromMarkerPath(markerPath)
  return {
    markerPath,
    darkmarkRoot,
    rows: [
      {
        relativePath: markerPath,
        name: DARKMARK_MARKER_FILENAME,
        kind: 'file',
        size: new Blob([json]).size,
        lastModified: Date.now(),
      },
    ],
  }
}
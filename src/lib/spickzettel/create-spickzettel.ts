import type { RawFileRow } from '../build-manifest'
import type { FileSourceStore } from '../file-sources'
import { writeTextToStore } from '../file-sources'
import { sanitizeNewName } from '../create-workspace'
import { newSpickzettelJson } from './spickzettel-template'
import { pickNewSpickzettelPath, spickzettelFileName } from './spickzettel-paths'

export async function createSpickzettelInScope(
  store: FileSourceStore,
  parentPath: string,
  fileName?: string,
  indexedPaths: string[] = [],
  title?: string,
): Promise<{ relativePath: string; row: RawFileRow; json: string }> {
  let relativePath: string
  if (fileName?.trim()) {
    const safe = sanitizeNewName(fileName, 'Spickzettel')
    const name = safe.toLowerCase().endsWith('.spickzettel.json')
      ? safe
      : spickzettelFileName(safe.replace(/\.spickzettel\.json$/i, ''))
    relativePath = parentPath ? `${parentPath}/${name}` : name
  } else {
    relativePath = pickNewSpickzettelPath(parentPath, indexedPaths)
  }
  const docTitle =
    title?.trim() ||
    relativePath.split('/').pop()?.replace(/\.spickzettel\.json$/i, '') ||
    'Spickzettel'
  const json = newSpickzettelJson(docTitle)
  await writeTextToStore(store, relativePath, json)
  const name = relativePath.split('/').pop() ?? relativePath
  const row: RawFileRow = {
    relativePath,
    name,
    kind: 'file',
    size: new Blob([json]).size,
    lastModified: Date.now(),
  }
  return { relativePath, row, json }
}
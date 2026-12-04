import type { RawFileRow } from '../build-manifest'
import type { FileSourceStore } from '../file-sources'
import { writeTextToStore } from '../file-sources'
import { sanitizeNewName } from '../create-workspace'
import { newEt2BoardJson } from './et2-board-template'
import { et2FileName, pickNewEt2Path } from './et2-board-paths'

export async function createEt2BoardInScope(
  store: FileSourceStore,
  parentPath: string,
  fileName?: string,
  indexedPaths: string[] = [],
  title?: string,
): Promise<{ relativePath: string; row: RawFileRow; json: string }> {
  let relativePath: string
  if (fileName?.trim()) {
    const safe = sanitizeNewName(fileName, 'Board')
    const name = safe.toLowerCase().endsWith('.et2.json')
      ? safe
      : et2FileName(safe.replace(/\.et2\.json$/i, ''))
    relativePath = parentPath ? `${parentPath}/${name}` : name
  } else {
    relativePath = pickNewEt2Path(parentPath, indexedPaths)
  }
  const boardTitle =
    title?.trim() || relativePath.split('/').pop()?.replace(/\.et2\.json$/i, '') || 'Neues ET2-Board'
  const json = newEt2BoardJson(boardTitle)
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
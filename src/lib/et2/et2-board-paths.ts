import { isEt2BoardSnapshot } from '../../types/et2-legacy'

export const ET2_JSON_SUFFIX = '.et2.json'

export function isEt2JsonPath(path: string): boolean {
  const lower = path.toLowerCase()
  if (lower.endsWith(ET2_JSON_SUFFIX)) return true
  const base = lower.split('/').pop() ?? lower
  return base === 'et2-board.json'
}

export function et2FileName(title: string): string {
  const base = title.trim() || 'Board'
  const safe = base.replace(/[<>:"/\\|?*]/g, '-').replace(/\s+/g, ' ')
  return `${safe}.et2.json`
}

export function pickNewEt2Path(parentPath: string, indexedPaths: string[]): string {
  const base = parentPath ? `${parentPath}/` : ''
  let n = 1
  let name = 'Board.et2.json'
  const existing = new Set(indexedPaths.map((p) => p.toLowerCase()))
  while (existing.has(`${base}${name}`.toLowerCase())) {
    n += 1
    name = `Board-${n}.et2.json`
  }
  return `${base}${name}`
}

export function isEt2BoardSnapshotText(text: string): boolean {
  const trimmed = text.trim()
  if (!trimmed.startsWith('{')) return false
  try {
    return isEt2BoardSnapshot(JSON.parse(trimmed) as unknown)
  } catch {
    return false
  }
}

/** Such-Tags für ET2-Board-Dateien in Manifest/Metadaten-Index. */
export const ET2_BOARD_SEARCH_TAGS = 'et2 board hierarchical-task-manager'
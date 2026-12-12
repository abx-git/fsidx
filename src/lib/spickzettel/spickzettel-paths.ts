import { isSpickzettelDocumentText } from './parse'

export const SPICKZETTEL_JSON_SUFFIX = '.spickzettel.json'

export function isSpickzettelJsonPath(path: string): boolean {
  const lower = path.replace(/\\/g, '/').toLowerCase()
  if (lower.endsWith(SPICKZETTEL_JSON_SUFFIX)) return true
  const base = lower.split('/').pop() ?? lower
  return base === 'spickzettel.json'
}

export function spickzettelFileName(title: string): string {
  const base = title.trim() || 'Spickzettel'
  const safe = base.replace(/[<>:"/\\|?*]/g, '-').replace(/\s+/g, ' ')
  const stem = safe.toLowerCase().endsWith('.spickzettel.json')
    ? safe.replace(/\.spickzettel\.json$/i, '')
    : safe.replace(/\.json$/i, '')
  return `${stem}.spickzettel.json`
}

export function pickNewSpickzettelPath(parentPath: string, indexedPaths: string[]): string {
  const base = parentPath ? `${parentPath.replace(/\/+$/, '')}/` : ''
  let n = 1
  let name = 'Spickzettel.spickzettel.json'
  const existing = new Set(indexedPaths.map((p) => p.toLowerCase()))
  while (existing.has(`${base}${name}`.toLowerCase())) {
    n += 1
    name = `Spickzettel-${n}.spickzettel.json`
  }
  return `${base}${name}`
}

export { isSpickzettelDocumentText }

export const SPICKZETTEL_SEARCH_TAGS = 'spickzettel cheat sheet prozedur befehl'
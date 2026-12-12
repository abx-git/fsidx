import type { CatalogDocument } from './catalog'
import { SPICKZETTEL_SCHEMA_VERSION } from './catalog'

export function serializeSpickzettelDocument(doc: CatalogDocument): string {
  return JSON.stringify({ ...doc, schemaVersion: SPICKZETTEL_SCHEMA_VERSION }, null, 2)
}

export function isSpickzettelDocumentShape(data: unknown): data is CatalogDocument {
  if (!data || typeof data !== 'object') return false
  const o = data as CatalogDocument
  return (
    o.root?.type === 'folder' &&
    Array.isArray(o.root.children) &&
    typeof o.title === 'string'
  )
}

export function parseSpickzettelDocument(text: string): CatalogDocument {
  const data = JSON.parse(text) as unknown
  if (!isSpickzettelDocumentShape(data)) {
    throw new Error('Ungültige Spickzettel-Datei (fsidx-spickzettel-v1).')
  }
  return data
}

export function isSpickzettelDocumentText(text: string): boolean {
  const trimmed = text.trim()
  if (!trimmed.startsWith('{')) return false
  try {
    return isSpickzettelDocumentShape(JSON.parse(trimmed) as unknown)
  } catch {
    return false
  }
}
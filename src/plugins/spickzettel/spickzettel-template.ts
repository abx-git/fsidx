import type { CatalogDocument } from './catalog'
import { SPICKZETTEL_SCHEMA_VERSION } from './catalog'
import { serializeSpickzettelDocument } from './parse'

export function newSpickzettelDocument(title: string): CatalogDocument {
  const doc: CatalogDocument = {
    schemaVersion: SPICKZETTEL_SCHEMA_VERSION,
    title: title.trim() || 'Spickzettel',
    updatedAt: new Date().toISOString(),
    root: {
      id: 'root',
      type: 'folder',
      name: 'Katalog',
      children: [
        {
          id: 'list-start',
          type: 'list',
          name: 'Erste Liste',
          description: '',
          entries: [],
        },
      ],
    },
  }
  return doc
}

export function newSpickzettelJson(title: string): string {
  return serializeSpickzettelDocument(newSpickzettelDocument(title))
}
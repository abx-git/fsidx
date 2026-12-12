import type { CatalogDocument } from './catalog'
import { parseSpickzettelDocument, serializeSpickzettelDocument } from './parse'
import gitWorkflowExampleJson from './examples/spickzettel.json?raw'

const JSON_MIME = 'application/json'

const SPICKZETTEL_PICKER_TYPES: OpenFilePickerAcceptType[] = [
  {
    description: 'Spickzettel JSON',
    accept: {
      [JSON_MIME]: ['.json', '.spickzettel.json'],
    },
  },
]

export function loadBundledGitWorkflowExample(): CatalogDocument {
  return parseSpickzettelDocument(gitWorkflowExampleJson)
}

export function prepareImportedSpickzettelDocument(imported: CatalogDocument): CatalogDocument {
  return {
    ...imported,
    updatedAt: new Date().toISOString(),
  }
}

export async function pickSpickzettelJsonWithFilePicker(): Promise<CatalogDocument | null> {
  if (typeof window.showOpenFilePicker !== 'function') {
    return null
  }
  try {
    const [handle] = await window.showOpenFilePicker({
      multiple: false,
      types: SPICKZETTEL_PICKER_TYPES,
    })
    const text = await (await handle.getFile()).text()
    return parseSpickzettelDocument(text)
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return null
    }
    throw err
  }
}

export async function readSpickzettelJsonFromFile(file: File): Promise<CatalogDocument> {
  const text = await file.text()
  return parseSpickzettelDocument(text)
}

export function spickzettelExportBaseName(fileName: string): string {
  return fileName.replace(/\.spickzettel\.json$/i, '').replace(/\.json$/i, '') || 'spickzettel'
}

export function downloadSpickzettelJson(doc: CatalogDocument, filename: string): void {
  const json = serializeSpickzettelDocument(doc)
  const blob = new Blob([json], { type: JSON_MIME })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

export function spickzettelImportAcceptAttribute(): string {
  return 'application/json,.json,.spickzettel.json'
}
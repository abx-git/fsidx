import type { RawFileRow } from '../build-manifest'
import type { FileSourceStore } from '../file-sources'
import { readTextFromStore, writeTextToStore } from '../file-sources'
import {
  FSIDX_TRELLO_FORMAT,
  type FsidxTrelloFile,
  type FsidxTrelloUiPrefs,
} from '../../types/trello-file'
import { isTrelloJsonPath, pickNewTrelloPath, TRELLO_JSON_SUFFIX, trelloFileName } from './trello-paths'

const TRELLO_BOARD_URL =
  /^https?:\/\/(?:www\.)?trello\.com\/b\/([a-zA-Z0-9]+)(?:\/[^/?#]*)?(?:\?.*)?$/i

export function parseTrelloBoardUrl(input: string): { shortLink: string; boardUrl: string } {
  const trimmed = input.trim()
  if (!trimmed) throw new Error('Board-URL fehlt.')
  let href = trimmed
  if (!trimmed.includes('://')) href = `https://${trimmed}`
  let url: URL
  try {
    url = new URL(href)
  } catch {
    throw new Error('Ungültige URL.')
  }
  const match = url.href.match(TRELLO_BOARD_URL)
  if (!match) {
    throw new Error('Erwartet eine Trello-Board-URL (trello.com/b/…).')
  }
  const shortLink = match[1]
  return { shortLink, boardUrl: `https://trello.com/b/${shortLink}` }
}

export function emptyTrelloFile(title: string): FsidxTrelloFile {
  return {
    format: FSIDX_TRELLO_FORMAT,
    version: 1,
    title: title.trim() || 'Trello',
  }
}

function parseUiPrefs(raw: unknown): FsidxTrelloUiPrefs | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const o = raw as Record<string, unknown>
  const ui: FsidxTrelloUiPrefs = {}
  if (typeof o.defaultListId === 'string' && o.defaultListId) ui.defaultListId = o.defaultListId
  if (typeof o.compactLists === 'boolean') ui.compactLists = o.compactLists
  return Object.keys(ui).length > 0 ? ui : undefined
}

export function parseTrelloFile(text: string): FsidxTrelloFile {
  let raw: unknown
  try {
    raw = JSON.parse(text) as unknown
  } catch {
    throw new Error('Kein gültiges JSON.')
  }
  if (!raw || typeof raw !== 'object') throw new Error('Ungültige Trello-Datei.')
  const o = raw as Partial<FsidxTrelloFile>
  if (o.format !== FSIDX_TRELLO_FORMAT || o.version !== 1) {
    throw new Error('Erwartet format fsidx-trello-v1, version 1.')
  }
  const title = typeof o.title === 'string' && o.title.trim() ? o.title : 'Trello'
  const boardId = typeof o.boardId === 'string' && o.boardId.trim() ? o.boardId.trim() : undefined
  const boardUrl = typeof o.boardUrl === 'string' && o.boardUrl.trim() ? o.boardUrl.trim() : undefined
  const shortLink =
    typeof o.shortLink === 'string' && o.shortLink.trim() ? o.shortLink.trim() : undefined
  const ui = parseUiPrefs(o.ui)
  return {
    format: FSIDX_TRELLO_FORMAT,
    version: 1,
    title,
    ...(boardId ? { boardId } : {}),
    ...(boardUrl ? { boardUrl } : {}),
    ...(shortLink ? { shortLink } : {}),
    ...(ui ? { ui } : {}),
  }
}

export async function readTrelloFileFromStore(
  store: FileSourceStore,
  relativePath: string,
): Promise<FsidxTrelloFile> {
  const text = await readTextFromStore(store, relativePath)
  return parseTrelloFile(text)
}

export function serializeTrelloFile(doc: FsidxTrelloFile): string {
  const normalized: FsidxTrelloFile = {
    format: FSIDX_TRELLO_FORMAT,
    version: 1,
    title: doc.title.trim() || 'Trello',
    ...(doc.boardId ? { boardId: doc.boardId } : {}),
    ...(doc.boardUrl ? { boardUrl: doc.boardUrl } : {}),
    ...(doc.shortLink ? { shortLink: doc.shortLink } : {}),
    ...(doc.ui && Object.keys(doc.ui).length > 0 ? { ui: doc.ui } : {}),
  }
  return `${JSON.stringify(normalized, null, 2)}\n`
}

export async function writeTrelloFileToStore(
  store: FileSourceStore,
  relativePath: string,
  doc: FsidxTrelloFile,
): Promise<{ row: RawFileRow; text: string }> {
  if (!isTrelloJsonPath(relativePath)) {
    throw new Error('Pfad muss auf .trello.json enden.')
  }
  const text = serializeTrelloFile(doc)
  await writeTextToStore(store, relativePath, text)
  const name = relativePath.split('/').pop() ?? relativePath
  const row: RawFileRow = {
    relativePath,
    name,
    kind: 'file',
    size: new Blob([text]).size,
    lastModified: Date.now(),
  }
  return { row, text }
}

export async function createNewTrelloFile(
  store: FileSourceStore,
  dirPath: string,
  options: { title?: string; indexedPaths?: string[]; fileName?: string },
): Promise<{ trelloPath: string; row: RawFileRow }> {
  const indexed = options.indexedPaths ?? []
  let trelloPath: string
  if (options.fileName?.trim()) {
    const fn = options.fileName.trim()
    const name = fn.toLowerCase().endsWith(TRELLO_JSON_SUFFIX)
      ? fn
      : trelloFileName(fn.replace(/\.json$/i, ''))
    trelloPath = dirPath ? `${dirPath}/${name}` : name
  } else {
    trelloPath = pickNewTrelloPath(dirPath, indexed)
  }
  const title = options.title?.trim() || 'Trello'
  const doc = emptyTrelloFile(title)
  const { row } = await writeTrelloFileToStore(store, trelloPath, doc)
  return { trelloPath, row }
}

export function applyBoardLinkToTrelloFile(
  doc: FsidxTrelloFile,
  board: { id: string; name: string; url: string; shortLink?: string },
): FsidxTrelloFile {
  return {
    ...doc,
    title: board.name.trim() || doc.title,
    boardId: board.id,
    boardUrl: board.url,
    ...(board.shortLink ? { shortLink: board.shortLink } : {}),
  }
}
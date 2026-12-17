import { extensionFromName } from '../mime-hint'
import { plainTextFromOpenDocumentBlob } from '../open-document-preview'
import { isFullTextIndexCandidate } from './candidates'
import { FULLTEXT_INDEX_MAX_BYTES, FULLTEXT_INDEX_MAX_CHARS } from './constants'

function normalizeWhitespace(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}

function stripHtml(html: string): string {
  return normalizeWhitespace(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' '),
  )
}

function clampText(text: string): string {
  if (text.length <= FULLTEXT_INDEX_MAX_CHARS) return text
  return text.slice(0, FULLTEXT_INDEX_MAX_CHARS)
}

async function readTextLimited(blob: Blob): Promise<string> {
  const slice =
    blob.size > FULLTEXT_INDEX_MAX_BYTES ? blob.slice(0, FULLTEXT_INDEX_MAX_BYTES) : blob
  return slice.text()
}

export async function extractFullTextFromBlob(
  relativePath: string,
  blob: Blob,
): Promise<string | null> {
  const ext = extensionFromName(relativePath) ?? ''
  if (!isFullTextIndexCandidate(relativePath, ext)) return null

  const lower = ext.toLowerCase()
  if (lower === 'odt' || lower === 'odp' || lower === 'fodt' || lower === 'fodp') {
    try {
      return clampText(normalizeWhitespace(await plainTextFromOpenDocumentBlob(blob, lower)))
    } catch {
      return null
    }
  }

  let raw: string
  try {
    raw = await readTextLimited(blob)
  } catch {
    return null
  }

  if (lower === 'html' || lower === 'htm') {
    return clampText(stripHtml(raw))
  }

  return clampText(normalizeWhitespace(raw))
}

export async function extractFullTextFromString(
  relativePath: string,
  text: string,
): Promise<string | null> {
  const ext = extensionFromName(relativePath) ?? ''
  if (!isFullTextIndexCandidate(relativePath, ext)) return null
  const lower = ext.toLowerCase()
  if (lower === 'odt' || lower === 'odp' || lower === 'fodt' || lower === 'fodp') {
    const blob = new Blob([text], { type: 'application/octet-stream' })
    return extractFullTextFromBlob(relativePath, blob)
  }
  if (lower === 'html' || lower === 'htm') return clampText(stripHtml(text))
  const capped =
    text.length > FULLTEXT_INDEX_MAX_CHARS ? text.slice(0, FULLTEXT_INDEX_MAX_CHARS) : text
  return clampText(normalizeWhitespace(capped))
}

export function combineMetadataAndContentBlob(metadataBlob: string, content: string): string {
  const body = content.trim()
  if (!body) return metadataBlob
  return `${metadataBlob} ${body}`.toLowerCase()
}
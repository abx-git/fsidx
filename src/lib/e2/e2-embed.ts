export const E2_EMBED_ORIGIN =
  (import.meta.env.VITE_E2_EMBED_ORIGIN as string | undefined)?.replace(/\/$/, '') ??
  'https://abx-git.github.io/E2'

export const EMBED_READY_MESSAGE = 'e2/embed-ready'
export const EMBED_LOAD_MESSAGE = 'e2/embed-load'
export const EMBED_DOCUMENT_MESSAGE = 'e2/embed-document'
export const EMBED_REQUEST_SAVE_MESSAGE = 'e2/embed-request-save'
export const EMBED_SAVE_ACK_MESSAGE = 'e2/embed-save-ack'
export const EMBED_DIRTY_MESSAGE = 'e2/embed-dirty'
export const EMBED_DOWNLOAD_MESSAGE = 'e2/embed-download'

export type E2EmbedLoadMessage = {
  type: typeof EMBED_LOAD_MESSAGE
  json: string
  hostFileId: string
  editable?: boolean
  autosave?: boolean
}

export type E2EmbedDocumentMessage = {
  type: typeof EMBED_DOCUMENT_MESSAGE
  json: string
  hostFileId: string
  revision: number
  reason: 'autosave' | 'flush'
}

export type E2EmbedReadyMessage = {
  type: typeof EMBED_READY_MESSAGE
  hostProtocol?: number
}

export function e2EmbedOrigin(): string {
  try {
    return new URL(E2_EMBED_ORIGIN).origin
  } catch {
    return E2_EMBED_ORIGIN
  }
}

/** Bump when fsidx needs a newer E2 embed/host UI (iframe cache bust). */
const E2_EMBED_UI_REV = '7'

export type E2EditorSurface = 'embed' | 'full'

function e2HostQueryBase(): URLSearchParams {
  const params = new URLSearchParams({
    boardAutoLoad: '0',
    hostUi: E2_EMBED_UI_REV,
  })
  if (typeof window !== 'undefined') {
    params.set('parentOrigin', window.location.origin)
  }
  return params
}

/** Read-only or inline preview — lightweight `/embed/` shell. */
export function buildE2EmbedUrl(canWrite: boolean): string {
  const params = e2HostQueryBase()
  params.set('embed', '1')
  params.set('editable', canWrite ? '1' : '0')
  return `${E2_EMBED_ORIGIN}/embed/?${params.toString()}`
}

/** Bearbeiten-Tab — volles E2 unter `/host/` (gleiches Host-Protokoll). */
export function buildE2HostEditorUrl(): string {
  const params = e2HostQueryBase()
  return `${E2_EMBED_ORIGIN}/host/?${params.toString()}`
}

export function buildE2IframeSrc(surface: E2EditorSurface, canWrite: boolean): string {
  return surface === 'full' ? buildE2HostEditorUrl() : buildE2EmbedUrl(canWrite)
}

export function parseE2EmbedMessage(data: unknown): Record<string, unknown> | null {
  if (!data || typeof data !== 'object') return null
  return data as Record<string, unknown>
}

/** Apply `e2/embed-download` from the E2 iframe (exports when sandbox blocks anchor downloads). */
export function applyE2EmbedDownloadMessage(msg: Record<string, unknown>): boolean {
  if (msg.type !== EMBED_DOWNLOAD_MESSAGE) return false
  const filename = typeof msg.filename === 'string' ? msg.filename.trim() : ''
  const mime = typeof msg.mime === 'string' ? msg.mime : 'application/octet-stream'
  const dataBase64 = typeof msg.dataBase64 === 'string' ? msg.dataBase64 : ''
  if (!filename || !dataBase64) return false
  const binary = atob(dataBase64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  const blob = new Blob([bytes], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
  return true
}
const base = (import.meta.env.BASE_URL as string | undefined) ?? '/'
const baseNorm = base.endsWith('/') ? base : `${base}/`

export const DARKMARK_EMBED_ORIGIN =
  (import.meta.env.VITE_DARKMARK_EMBED_ORIGIN as string | undefined)?.replace(/\/$/, '') ??
  (typeof window !== 'undefined' ? `${window.location.origin}${baseNorm}darkmark-embed.html` : '')

export const HOST_ROOT_MESSAGE = 'darkmark/host-root'
export const HOST_READY_MESSAGE = 'darkmark/host-ready'
export const HOST_MUTATED_MESSAGE = 'darkmark/host-mutated'

export const DARKMARK_MIN_HOST_PROTOCOL_VERSION = 1

const DARKMARK_EMBED_UI_REV = '1'

export function darkmarkEmbedOrigin(): string {
  try {
    return new URL(DARKMARK_EMBED_ORIGIN).origin
  } catch {
    return DARKMARK_EMBED_ORIGIN
  }
}

export function buildDarkmarkEmbedUrl(): string {
  const params = new URLSearchParams({
    embed: '1',
    hostUi: DARKMARK_EMBED_UI_REV,
  })
  if (typeof window !== 'undefined') {
    params.set('parentOrigin', window.location.origin)
  }
  const url = DARKMARK_EMBED_ORIGIN.includes('.html')
    ? DARKMARK_EMBED_ORIGIN
    : `${DARKMARK_EMBED_ORIGIN}/darkmark-embed.html`
  const join = url.includes('?') ? '&' : '?'
  return `${url}${join}${params.toString()}`
}

export function parseDarkmarkHostMessage(data: unknown): Record<string, unknown> | null {
  if (!data || typeof data !== 'object') return null
  return data as Record<string, unknown>
}
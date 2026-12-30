export const FSMAP_EMBED_ORIGIN =
  (import.meta.env.VITE_FSMAP_EMBED_ORIGIN as string | undefined)?.replace(/\/$/, '') ??
  'https://abx-git.github.io/fsmap'

export const HOST_ROOT_MESSAGE = 'fsmap/host-root'
export const HOST_READY_MESSAGE = 'fsmap/host-ready'
export const HOST_MUTATED_MESSAGE = 'fsmap/host-mutated'
export const HOST_OPEN_LOC_MESSAGE = 'fsmap/open-loc'

export const FSMAP_MIN_HOST_PROTOCOL_VERSION = 1

export function fsmapEmbedOrigin(): string {
  try {
    return new URL(FSMAP_EMBED_ORIGIN).origin
  } catch {
    return FSMAP_EMBED_ORIGIN
  }
}

export function buildFsmapEmbedUrl(locId?: string | null): string {
  const params = new URLSearchParams({ embed: '1' })
  if (typeof window !== 'undefined') {
    params.set('parentOrigin', window.location.origin)
  }
  if (locId?.trim()) params.set('locId', locId.trim())
  const base = FSMAP_EMBED_ORIGIN.endsWith('/') ? FSMAP_EMBED_ORIGIN : `${FSMAP_EMBED_ORIGIN}/`
  return `${base}embed.html?${params.toString()}`
}

export function parseFsmapHostMessage(data: unknown): Record<string, unknown> | null {
  if (!data || typeof data !== 'object') return null
  return data as Record<string, unknown>
}
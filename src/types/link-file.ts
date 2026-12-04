export const FSIDX_LINK_FORMAT = 'fsidx-link-v1' as const

/** Wie fsidx die Ziel-URL öffnet. Fehlt in älteren Dateien = `iframe`. */
export type FsidxLinkOpenIn = 'iframe' | 'tab'

export interface FsidxLinkFile {
  format: typeof FSIDX_LINK_FORMAT
  version: 1
  title: string
  url: string
  note?: string
  openIn?: FsidxLinkOpenIn
}
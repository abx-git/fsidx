/**
 * Maximale Wartezeit, falls das **Lesen** einer Vorschau-Datei hängt (PDF, Blob, …).
 * Timer wird nach erfolgreichem Laden immer gestoppt — nicht nach Öffnungszeit des Viewers.
 * Markdown: kein Lese-Timeout (`MARKDOWN_DISABLE_LOAD_TIMEOUT`).
 */
export const PREVIEW_LOAD_TIMEOUT_MS = 30_000

/** Markdown (Hook `useMarkdownDocument`) wartet ohne Abbruch auf die Platte. */
export const MARKDOWN_DISABLE_LOAD_TIMEOUT = true

export const PREVIEW_LOAD_TIMEOUT_MESSAGE =
  'Vorschau abgebrochen: Laden hat zu lange gedauert.'
/** Stabiler Fenstername der Haupt-App — Zurück-Links aus Hilfsseiten fokussieren dieses Tab. */
export const FSIDX_MAIN_WINDOW_NAME = 'fsidx-main'

const RBASE_APP_WINDOW_NAME = 'fsidx-r-base-app'

function safeWindowNamePart(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 100)
}

/** Haupt-Tab markieren, damit e2-edit / rbase-open ohne neues Tab zurücknavigieren können. */
export function claimFsidxMainWindowName(): void {
  if (typeof window === 'undefined') return
  if (!window.name?.trim()) window.name = FSIDX_MAIN_WINDOW_NAME
}

/**
 * Öffnet url im benannten Fenster (wiederverwendet vorhandenes Tab) und fokussiert es.
 * Kein `_blank` — verhindert weitere Tabs beim erneuten Öffnen oder Zurückkehren.
 */
export function openOrFocusNamedWindow(url: string, windowName: string): Window | null {
  const child = window.open(url, windowName)
  try {
    child?.focus()
  } catch {
    /* cross-origin */
  }
  return child
}

/** Bearbeiten / Hilfsseiten im gleichen fsidx-Haupttab laden — kein zusätzliches Browser-Tab. */
export function navigateFsidxMainTo(url: string): void {
  if (typeof window === 'undefined') return
  if (window.name === FSIDX_MAIN_WINDOW_NAME) {
    window.location.assign(url)
    return
  }
  openOrFocusNamedWindow(url, FSIDX_MAIN_WINDOW_NAME)
}

export function e2EditorWindowName(relativePath: string): string {
  return `fsidx-e2-edit:${safeWindowNamePart(relativePath)}`
}

export function rBaseOpenWindowName(relativePath: string): string {
  return `fsidx-rbase-open:${safeWindowNamePart(relativePath)}`
}

export function openRBaseAppWindow(url: string): void {
  openOrFocusNamedWindow(url, RBASE_APP_WINDOW_NAME)
}
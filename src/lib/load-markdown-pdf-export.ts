/**
 * Lädt den PDF-Export-Chunk. Nach Deploys zeigt der Service Worker manchmal noch
 * eine alte Haupt-Bundle-Referenz auf gelöschte Asset-Hashes — einmal Cache leeren und erneut versuchen.
 */
export async function loadMarkdownPdfExportModule(): Promise<
  typeof import('./markdown-pdf-export')
> {
  try {
    return await import('./markdown-pdf-export')
  } catch (first) {
    await bustStaleAssetCaches()
    try {
      return await import('./markdown-pdf-export')
    } catch {
      const hint =
        'PDF-Modul konnte nicht geladen werden (veralteter Seiten-Cache nach Update). Bitte Seite neu laden (Strg+F5 oder „Aktualisieren“ im fsidx-Banner).'
      if (first instanceof Error && first.message) {
        throw new Error(`${hint} (${first.message})`)
      }
      throw new Error(hint)
    }
  }
}

async function bustStaleAssetCaches(): Promise<void> {
  if ('caches' in window) {
    const keys = await caches.keys()
    await Promise.all(keys.map((key) => caches.delete(key)))
  }
  if ('serviceWorker' in navigator) {
    const reg = await navigator.serviceWorker.getRegistration()
    await reg?.update()
  }
}
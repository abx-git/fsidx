/**
 * Vorschau-Hooks sollen nicht neu lesen, wenn nur Metadaten im
 * {@link FileSourceStore} wechseln (z. B. vaultRoots nach Hintergrund-Index).
 */
export function shouldReloadPreviewFile(opts: {
  path: string | null
  loadedPath: string | null
  fileSourcesConnected: boolean
  hadFileSources: boolean
}): boolean {
  if (!opts.path) return false
  if (opts.fileSourcesConnected && !opts.hadFileSources) return true
  if (opts.loadedPath !== opts.path) return true
  return false
}
import type { IndexingPhase, ManifestStats } from '../types'

export type IndexStorageMode = 'memory' | 'paged' | 'imported' | 'unknown'

export function resolveIndexStorageMode(
  indexMode: 'memory' | 'paged',
  sourceKind: 'handles' | 'files' | 'import' | null,
  onDiskWarning: string | null,
): IndexStorageMode {
  if (sourceKind === 'import') return 'imported'
  if (sourceKind === 'files' || onDiskWarning) return 'memory'
  if (indexMode === 'paged') return 'paged'
  if (indexMode === 'memory') return 'memory'
  return 'unknown'
}

export function indexStorageLabel(mode: IndexStorageMode): string {
  switch (mode) {
    case 'paged':
      return 'Lokal (.fsidx)'
    case 'memory':
      return 'Im Speicher'
    case 'imported':
      return 'Import (JSON)'
    default:
      return '—'
  }
}

export function indexingPhaseLabel(phase: IndexingPhase): string {
  switch (phase) {
    case 'idle':
      return 'Bereit'
    case 'reading':
      return 'Laden…'
    case 'building':
      return 'Aufbau…'
    case 'indexing':
      return 'Indizierung…'
    case 'ready':
      return 'Index bereit'
    case 'error':
      return 'Fehler'
    default:
      return phase
  }
}

export function indexProgressPercent(
  scanned: number,
  total: number | undefined,
): number | null {
  if (total == null || total <= 0) return null
  return Math.min(100, Math.round((scanned / total) * 100))
}

export function formatIndexCounts(stats: ManifestStats | null | undefined): string | null {
  if (!stats) return null
  const entries = stats.files + stats.directories
  return `${stats.files.toLocaleString('de-DE')} Dateien · ${stats.directories.toLocaleString('de-DE')} Ordner · ${entries.toLocaleString('de-DE')} Einträge`
}

export function formatScannedProgress(
  scanned: number,
  total: number | undefined,
): string {
  if (total != null && total > 0) {
    return `${scanned.toLocaleString('de-DE')} / ${total.toLocaleString('de-DE')} verarbeitet`
  }
  return `${scanned.toLocaleString('de-DE')} Einträge verarbeitet`
}
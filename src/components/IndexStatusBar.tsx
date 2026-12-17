import type { FileIndexManifest, IndexingProgress } from '../types'
import type { WorkspaceSourceKind } from '../lib/workspace-persist'
import {
  formatIndexCounts,
  formatScannedProgress,
  indexProgressPercent,
  indexingPhaseLabel,
  indexStorageLabel,
  resolveIndexStorageMode,
} from '../lib/index-status'
import { useJsHeapUsage } from '../hooks/useJsHeapUsage'

interface IndexStatusBarProps {
  progress: IndexingProgress
  indexMode: 'memory' | 'paged'
  sourceKind: WorkspaceSourceKind | null
  manifest: FileIndexManifest | null
  onDiskWarning: string | null
  sessionReady: boolean
  canRunFullTextBackfill?: boolean
  onRunFullTextBackfill?: () => void
}

export function IndexStatusBar({
  progress,
  indexMode,
  sourceKind,
  manifest,
  onDiskWarning,
  sessionReady,
  canRunFullTextBackfill = false,
  onRunFullTextBackfill,
}: IndexStatusBarProps) {
  const heapLabel = useJsHeapUsage()
  const storageMode = resolveIndexStorageMode(indexMode, sourceKind, onDiskWarning)
  const busy = progress.phase === 'reading' || progress.phase === 'building' || progress.phase === 'indexing'
  const percent = busy ? indexProgressPercent(progress.scanned, progress.total) : null
  const counts = formatIndexCounts(manifest?.stats)
  const showBar = Boolean(manifest) || !sessionReady || busy || progress.phase === 'error'

  if (!showBar) return null

  return (
    <footer
      className="fsidx-index-status shrink-0 border-t border-zinc-200 bg-zinc-100/95 px-3 py-1 text-[11px] text-zinc-700 backdrop-blur-sm dark:border-zinc-800 dark:bg-zinc-900/95 dark:text-zinc-300"
      role="status"
      aria-live="polite"
      style={{ paddingBottom: 'max(0.25rem, env(safe-area-inset-bottom))' }}
    >
      <div className="flex min-h-5 flex-wrap items-center gap-x-3 gap-y-0.5">
        <span className="shrink-0 font-medium text-zinc-800 dark:text-zinc-100">
          {indexingPhaseLabel(progress.phase)}
        </span>
        {busy && (
          <span className="shrink-0 tabular-nums">
            {formatScannedProgress(progress.scanned, progress.total)}
          </span>
        )}
        {counts && <span className="min-w-0 truncate tabular-nums">{counts}</span>}
        <span className="shrink-0 rounded bg-zinc-200/80 px-1.5 py-px dark:bg-zinc-800">
          {indexStorageLabel(storageMode)}
        </span>
        {heapLabel && (
          <span className="shrink-0 tabular-nums text-zinc-500 dark:text-zinc-400" title="JavaScript-Speicher (Chromium)">
            JS-Heap: {heapLabel}
          </span>
        )}
        {canRunFullTextBackfill && onRunFullTextBackfill && !busy && (
          <button
            type="button"
            className="shrink-0 rounded border border-zinc-300 bg-white px-1.5 py-px text-[11px] font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
            onClick={() => onRunFullTextBackfill()}
            title="Liest alle Text-Dateien (Stufe 1/2) ein und aktualisiert die .fsidx-Such-Shards"
          >
            Volltext nachladen
          </button>
        )}
        {progress.message && busy && (
          <span className="min-w-0 truncate text-zinc-500 dark:text-zinc-400">{progress.message}</span>
        )}
        {onDiskWarning && (
          <span className="min-w-0 truncate text-amber-800 dark:text-amber-200" title={onDiskWarning}>
            {onDiskWarning}
          </span>
        )}
        {progress.phase === 'error' && progress.message && (
          <span className="min-w-0 truncate text-red-700 dark:text-red-300">{progress.message}</span>
        )}
      </div>
      {busy && (
        <div
          className="mt-1 h-1 w-full overflow-hidden rounded-full bg-zinc-300/80 dark:bg-zinc-700"
          role="progressbar"
          aria-busy={percent == null ? true : undefined}
          {...(percent != null
            ? { 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': percent }
            : {})}
          aria-label="Indizierungsfortschritt"
        >
          {percent != null ? (
            <div
              className="h-full rounded-full bg-emerald-600 transition-[width] duration-300 dark:bg-emerald-500"
              style={{ width: `${percent}%` }}
            />
          ) : (
            <div className="fsidx-index-status-indeterminate h-full w-1/3 rounded-full bg-emerald-600 dark:bg-emerald-500" />
          )}
        </div>
      )}
    </footer>
  )
}
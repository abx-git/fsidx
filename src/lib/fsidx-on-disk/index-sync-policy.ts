import type { FsidxMeta } from './types'
import { LARGE_INDEX_SYNC_MIN_INTERVAL_MS, MEMORY_INDEX_MAX_ENTRIES } from './constants'

export function indexEntryCount(meta: FsidxMeta): number {
  return meta.stats.files + meta.stats.directories
}

/** Unvollständiger Erst-Walk: inkrementeller Sync würde nur doppelt scannen. */
export function shouldResumeIncompleteWalk(meta: FsidxMeta): boolean {
  return meta.indexIncomplete === true
}

/**
 * Nach Reload: große, abgeschlossene Indizes nicht bei jedem Tab-Start erneut
 * vollständig mit dem Dateisystem abgleichen.
 */
export function shouldRunBackgroundIncrementalSync(meta: FsidxMeta, nowMs = Date.now()): boolean {
  if (shouldResumeIncompleteWalk(meta)) return false
  const count = indexEntryCount(meta)
  if (count <= MEMORY_INDEX_MAX_ENTRIES) return true
  const indexedAt = Date.parse(meta.indexedAt)
  if (!Number.isFinite(indexedAt)) return true
  return nowMs - indexedAt >= LARGE_INDEX_SYNC_MIN_INTERVAL_MS
}

/** Volltext-Backfill nach Sync nur bei kleinen Workspaces oder wenn Shards neu gebaut wurden. */
export function shouldRunFullTextBackfillAfterSync(
  entryCount: number,
  searchShardsRebuilt: boolean,
): boolean {
  if (!searchShardsRebuilt) return false
  return entryCount <= MEMORY_INDEX_MAX_ENTRIES
}
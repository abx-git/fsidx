import { describe, expect, it } from 'vitest'
import type { FsidxMeta } from './types'
import {
  indexEntryCount,
  shouldResumeIncompleteWalk,
  shouldRunBackgroundIncrementalSync,
  shouldRunFullTextBackfillAfterSync,
} from './index-sync-policy'
import { LARGE_INDEX_SYNC_MIN_INTERVAL_MS, MEMORY_INDEX_MAX_ENTRIES } from './constants'

function meta(partial: Partial<FsidxMeta> & { stats?: FsidxMeta['stats'] }): FsidxMeta {
  return {
    format: 1,
    generator: 'fsidx',
    rootName: 'workspace',
    generation: 1,
    indexedAt: new Date().toISOString(),
    lastFullWalkAt: new Date().toISOString(),
    stats: { files: 0, directories: 1, totalBytes: 0, maxDepth: 0 },
    vaultRoots: [],
    ...partial,
  }
}

describe('index-sync-policy', () => {
  it('resumes when indexIncomplete', () => {
    expect(shouldResumeIncompleteWalk(meta({ indexIncomplete: true }))).toBe(true)
    expect(shouldResumeIncompleteWalk(meta({ indexIncomplete: false }))).toBe(false)
  })

  it('always syncs small indexes', () => {
    const m = meta({
      stats: { files: MEMORY_INDEX_MAX_ENTRIES - 1, directories: 0, totalBytes: 0, maxDepth: 0 },
    })
    expect(shouldRunBackgroundIncrementalSync(m)).toBe(true)
  })

  it('throttles background sync for large complete indexes', () => {
    const fresh = meta({
      stats: { files: MEMORY_INDEX_MAX_ENTRIES + 1, directories: 0, totalBytes: 0, maxDepth: 0 },
      indexedAt: new Date().toISOString(),
    })
    expect(shouldRunBackgroundIncrementalSync(fresh, Date.now())).toBe(false)

    const staleAt = Date.now() - LARGE_INDEX_SYNC_MIN_INTERVAL_MS - 1
    const stale = meta({
      stats: { files: MEMORY_INDEX_MAX_ENTRIES + 1, directories: 0, totalBytes: 0, maxDepth: 0 },
      indexedAt: new Date(staleAt).toISOString(),
    })
    expect(shouldRunBackgroundIncrementalSync(stale, Date.now())).toBe(true)
  })

  it('skips backfill for large indexes after shard rebuild', () => {
    const large = MEMORY_INDEX_MAX_ENTRIES + 1
    expect(shouldRunFullTextBackfillAfterSync(large, true)).toBe(false)
    expect(shouldRunFullTextBackfillAfterSync(MEMORY_INDEX_MAX_ENTRIES, true)).toBe(true)
    expect(shouldRunFullTextBackfillAfterSync(10, false)).toBe(false)
  })

  it('indexEntryCount sums files and directories', () => {
    expect(
      indexEntryCount(
        meta({
          stats: { files: 3, directories: 2, totalBytes: 0, maxDepth: 0 },
        }),
      ),
    ).toBe(5)
  })
})
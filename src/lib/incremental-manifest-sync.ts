import type { FileIndexManifest, IndexEntry } from '../types'
import type { RawFileRow } from './build-manifest'
import type { FileSourceStore } from './file-sources'
import { appendRowsToManifest } from './manifest-append'
import { removePathFromManifest } from './manifest-remove'
import { rebuildManifestTreeFromEntries } from './manifest-sync-tree'
import { walkDirectoryIndexInBackground } from './directory-picker'
import { resolveDirectoryHandleAtPath } from './r-base/rbase-handle'

function entryFingerprint(e: IndexEntry): string {
  return `${e.lastModified ?? 0}:${e.size ?? 0}`
}

async function fileRowWithStat(
  store: Extract<FileSourceStore, { kind: 'handles' }>,
  relativePath: string,
  name: string,
): Promise<RawFileRow | null> {
  try {
    const parent = relativePath.includes('/')
      ? relativePath.slice(0, relativePath.lastIndexOf('/'))
      : ''
    const dir = await resolveDirectoryHandleAtPath(store.root, parent)
    const handle = await dir.getFileHandle(name)
    store.handles.set(relativePath, handle)
    const file = await handle.getFile()
    return {
      relativePath,
      name,
      kind: 'file',
      size: file.size,
      lastModified: file.lastModified,
    }
  } catch {
    return null
  }
}

/**
 * Gleicht den Manifest-Index mit dem Dateisystem ab (Pfad-Diff + Fingerprints
 * nur für bestehende Dateien — kein vollständiger Neuaufbau).
 */
export async function syncManifestIncrementally(
  manifest: FileIndexManifest,
  store: Extract<FileSourceStore, { kind: 'handles' }> & {
    vaultRoots: string[]
    rbaseRoots: string[]
    darkmarkRoots: string[]
  },
  options?: {
    onProgress?: (scanned: number) => void
    shouldAbort?: () => boolean
  },
): Promise<FileIndexManifest | null> {
  const diskPaths = new Map<string, RawFileRow>()
  const indexedByPath = new Map(manifest.entries.map((e) => [e.path, e]))

  await walkDirectoryIndexInBackground(store.root, store, {
    onProgress: (n) => options?.onProgress?.(n),
    shouldAbort: options?.shouldAbort,
    onBatch: (batch) => {
      for (const row of batch) diskPaths.set(row.relativePath, row)
    },
  })

  let next = manifest
  let changed = false

  for (const entry of manifest.entries) {
    if (diskPaths.has(entry.path)) continue
    const removed = removePathFromManifest(
      next,
      entry.path,
      entry.kind === 'directory' ? 'directory' : 'file',
    )
    if (removed) {
      next = removed
      changed = true
    }
  }

  const addRows: RawFileRow[] = []
  for (const row of diskPaths.values()) {
    if (indexedByPath.has(row.relativePath)) continue
    if (row.kind === 'file') {
      const stat = await fileRowWithStat(store, row.relativePath, row.name)
      if (stat) addRows.push(stat)
    } else {
      addRows.push(row)
    }
  }
  if (addRows.length > 0) {
    next = appendRowsToManifest(next, addRows)
    changed = true
  }

  for (const entry of next.entries) {
    if (entry.kind !== 'file' || !diskPaths.has(entry.path)) continue
    const stat = await fileRowWithStat(store, entry.path, entry.name)
    if (!stat) continue
    const fp = `${stat.lastModified ?? 0}:${stat.size ?? 0}`
    if (fp === entryFingerprint(entry)) continue
    const removed = removePathFromManifest(next, entry.path, 'file')
    if (removed) {
      next = appendRowsToManifest(removed, [stat])
      changed = true
    }
  }

  if (!changed) return null
  return {
    ...rebuildManifestTreeFromEntries(next),
    indexedAt: new Date().toISOString(),
  }
}
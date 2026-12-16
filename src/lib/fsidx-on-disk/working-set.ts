import type { FileIndexManifest, IndexEntry, IndexNode } from '../../types'
import { rebuildManifestTreeFromEntries } from '../manifest-sync-tree'
import { parentPathOf } from './entry-id'
import type { FsidxDirShard } from './types'
import { shardToEntries } from './dir-shard'

export function emptyWorkingManifest(rootName: string, indexedAt: string): FileIndexManifest {
  const root: IndexNode = {
    id: 'root',
    kind: 'directory',
    name: rootName,
    path: '',
    depth: 0,
    children: [],
  }
  return {
    version: 1,
    indexedAt,
    rootName,
    stats: { files: 0, directories: 1, totalBytes: 0, maxDepth: 0 },
    tree: root,
    entries: [],
  }
}

/** Replace direct children of `dirPath` with shard children; drop stale descendants. */
export function mergeDirShardIntoWorkingSet(
  manifest: FileIndexManifest,
  shard: FsidxDirShard,
): FileIndexManifest {
  const dirPath = shard.path
  const nextChildren = shardToEntries(shard)
  const keepNames = new Set(nextChildren.map((e) => e.name))
  const staleChildPaths = new Set<string>()

  for (const e of manifest.entries) {
    if (e.parentPath !== dirPath) continue
    if (!keepNames.has(e.name)) staleChildPaths.add(e.path)
  }

  const entries = manifest.entries.filter((e) => {
    if (e.parentPath === dirPath) return false
    if (staleChildPaths.has(e.path)) return false
    for (const stale of staleChildPaths) {
      if (e.path.startsWith(`${stale}/`)) return false
    }
    return true
  })

  const byPath = new Set(entries.map((e) => e.path))
  for (const child of nextChildren) {
    if (!byPath.has(child.path)) entries.push(child)
  }

  return rebuildManifestTreeFromEntries({
    ...manifest,
    entries,
  })
}

export function mergeEntriesIntoWorkingSet(
  manifest: FileIndexManifest,
  extra: IndexEntry[],
): FileIndexManifest {
  if (extra.length === 0) return manifest
  const byPath = new Map(manifest.entries.map((e) => [e.path, e]))
  for (const e of extra) byPath.set(e.path, e)
  return rebuildManifestTreeFromEntries({
    ...manifest,
    entries: [...byPath.values()],
  })
}

export function dirsNeededForPath(currentPath: string, extraExpanded: Iterable<string> = []): string[] {
  const need = new Set<string>([''])
  if (currentPath) {
    const parts = currentPath.split('/').filter(Boolean)
    let built = ''
    for (const part of parts) {
      built = built ? `${built}/${part}` : part
      need.add(parentPathOf(built))
      need.add(built)
    }
  }
  for (const p of extraExpanded) need.add(p)
  return [...need]
}

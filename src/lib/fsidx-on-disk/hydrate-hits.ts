import type { IndexEntry } from '../../types'
import { dirChildToEntry } from './dir-shard'
import { parentPathOf } from './entry-id'
import { readDirShard, type FsidxFileIO } from './io'

export async function hydratePathsFromDirShards(
  io: FsidxFileIO,
  paths: string[],
): Promise<IndexEntry[]> {
  const byParent = new Map<string, Set<string>>()
  for (const p of paths) {
    const parent = parentPathOf(p)
    const name = parent ? p.slice(parent.length + 1) : p
    let set = byParent.get(parent)
    if (!set) {
      set = new Set()
      byParent.set(parent, set)
    }
    set.add(name)
  }
  const entries: IndexEntry[] = []
  for (const [parent, names] of byParent) {
    const shard = await readDirShard(io, parent)
    if (!shard) continue
    for (const child of shard.children) {
      if (names.has(child.name)) entries.push(dirChildToEntry(parent, child))
    }
  }
  return entries
}

export function entriesToDirChildren(
  entries: IndexEntry[],
  parentPath: string,
): { name: string; kind: IndexEntry['kind']; extension?: string; size?: number; lastModified?: number; hasSubdirs?: boolean }[] {
  return entries
    .filter((e) => e.parentPath === parentPath)
    .map((e) => ({
      name: e.name,
      kind: e.kind,
      extension: e.extension,
      size: e.size,
      lastModified: e.lastModified,
      hasSubdirs: e.hasSubdirs,
    }))
}

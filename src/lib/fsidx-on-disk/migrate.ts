import type { FileIndexManifest, IndexEntry } from '../../types'
import { MEMORY_INDEX_MAX_ENTRIES } from './constants'
import { groupRowsIntoDirShards } from './dir-shard'
import { addPathToTokenBuilder, builderToTokenShards, createTokenShardBuilder } from './search-shards'
import { buildFsidxEt2Index, isEt2IndexPath } from './et2-index'
import type { FsidxDirShard, FsidxMeta, FsidxTokenShard } from './types'
import { FSIDX_FORMAT, FSIDX_GENERATOR } from './constants'

export function shouldUseMemoryIndex(entryCount: number): boolean {
  return entryCount <= MEMORY_INDEX_MAX_ENTRIES
}

export function manifestToDirShards(manifest: FileIndexManifest): FsidxDirShard[] {
  const rows = manifest.entries.map((e) => ({
    relativePath: e.path,
    name: e.name,
    kind: e.kind,
    size: e.size,
    lastModified: e.lastModified,
  }))
  const grouped = groupRowsIntoDirShards(rows)
  const shards: FsidxDirShard[] = []
  for (const [path, children] of grouped) {
    shards.push({ path, children })
  }
  if (!grouped.has('')) shards.push({ path: '', children: [] })
  return shards
}

export function manifestToTokenShards(entries: IndexEntry[]): FsidxTokenShard[] {
  const builder = createTokenShardBuilder()
  for (const e of entries) {
    addPathToTokenBuilder(builder, e.searchText, e.path)
  }
  return builderToTokenShards(builder)
}

export function manifestToFsidxMeta(
  manifest: FileIndexManifest,
  extras?: { vaultRoots?: string[]; rbaseRoots?: string[] },
): FsidxMeta {
  return {
    format: FSIDX_FORMAT,
    generator: FSIDX_GENERATOR,
    rootName: manifest.rootName,
    generation: 1,
    indexedAt: manifest.indexedAt,
    lastFullWalkAt: manifest.indexedAt,
    stats: manifest.stats,
    vaultRoots: extras?.vaultRoots,
    rbaseRoots: extras?.rbaseRoots,
  }
}

export function manifestToEt2Index(manifest: FileIndexManifest) {
  return buildFsidxEt2Index(manifest.entries.filter((e) => isEt2IndexPath(e.path)).map((e) => e.path))
}

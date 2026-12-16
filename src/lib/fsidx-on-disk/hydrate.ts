import type { FileIndexManifest } from '../../types'
import { rebuildManifestTreeFromEntries } from '../manifest-sync-tree'
import { shardToEntries } from './dir-shard'
import { emptyWorkingManifest } from './working-set'
import { FSIDX_DIR_NAME, FSIDX_DIRS_SUBDIR } from './constants'
import type { FsidxFileIO } from './io'
import type { FsidxDirShard, FsidxMeta } from './types'

export async function hydrateManifestFromDirShards(
  io: FsidxFileIO,
  meta: FsidxMeta,
): Promise<FileIndexManifest> {
  const names = await io.list(`${FSIDX_DIR_NAME}/${FSIDX_DIRS_SUBDIR}`)
  const entries = []
  for (const name of names) {
    if (!name.endsWith('.json')) continue
    const data = await io.readJson(`${FSIDX_DIR_NAME}/${FSIDX_DIRS_SUBDIR}/${name}`)
    if (!data || typeof data !== 'object') continue
    const shard = data as FsidxDirShard
    if (!Array.isArray(shard.children)) continue
    entries.push(...shardToEntries(shard))
  }
  const base = emptyWorkingManifest(meta.rootName, meta.indexedAt)
  return rebuildManifestTreeFromEntries({
    ...base,
    stats: meta.stats,
    entries,
  })
}

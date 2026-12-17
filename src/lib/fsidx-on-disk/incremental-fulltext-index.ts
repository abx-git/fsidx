import {
  addPathToTokenBuilder,
  builderToTokenShards,
  createTokenShardBuilder,
  mergeTokenShard,
} from './search-shards'
import { FSIDX_SEARCH_SUBDIR } from './constants'
import { fsidxRel, readAllTokenShards, readTokenShard, writeTokenShard, type FsidxFileIO } from './io'
import type { FsidxTokenShard } from './types'

export function removePathFromTokenShard(shard: FsidxTokenShard, path: string): FsidxTokenShard | null {
  const tokenToPaths: Record<string, string[]> = {}
  let changed = false
  for (const [token, paths] of Object.entries(shard.tokenToPaths)) {
    const filtered = paths.filter((p) => p !== path)
    if (filtered.length !== paths.length) changed = true
    if (filtered.length > 0) tokenToPaths[token] = filtered
  }
  if (!changed) return null
  return { key: shard.key, tokenToPaths }
}

export async function removePathFromAllTokenShards(io: FsidxFileIO, path: string): Promise<void> {
  const shards = await readAllTokenShards(io)
  for (const shard of shards) {
    const next = removePathFromTokenShard(shard, path)
    if (!next) continue
    if (Object.keys(next.tokenToPaths).length === 0) {
      await io.remove(fsidxRel(`${FSIDX_SEARCH_SUBDIR}/${shard.key}.json`))
    } else {
      await writeTokenShard(io, next)
    }
  }
}

/** Ersetzt alle Token-Einträge für `path` durch einen neuen Such-Blob. */
export async function upsertPathSearchBlob(
  io: FsidxFileIO,
  path: string,
  searchBlob: string,
): Promise<void> {
  await removePathFromAllTokenShards(io, path)
  const builder = createTokenShardBuilder()
  addPathToTokenBuilder(builder, searchBlob, path)
  for (const delta of builderToTokenShards(builder)) {
    const existing = await readTokenShard(io, delta.key)
    const merged = existing ? mergeTokenShard(existing, delta) : delta
    await writeTokenShard(io, merged)
  }
}
import type { FileIndexManifest } from '../../types'
import { writeDirShard, writeEt2Index, writeMeta, writeTokenShard, type FsidxFileIO } from './io'
import { manifestToDirShards, manifestToEt2Index, manifestToFsidxMeta, manifestToTokenShards } from './migrate'

export async function writeManifestToFsidx(
  io: FsidxFileIO,
  manifest: FileIndexManifest,
  extras?: { vaultRoots?: string[]; rbaseRoots?: string[] },
): Promise<void> {
  const meta = manifestToFsidxMeta(manifest, extras)
  for (const shard of manifestToDirShards(manifest)) {
    await writeDirShard(io, shard)
  }
  for (const shard of manifestToTokenShards(manifest.entries)) {
    await writeTokenShard(io, shard)
  }
  await writeEt2Index(io, manifestToEt2Index(manifest))
  await writeMeta(io, meta)
}

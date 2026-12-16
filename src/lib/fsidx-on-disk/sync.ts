import type { RawFileRow } from '../build-manifest'
import { isVaultDirectory } from '../vault/vault-detect'
import { shouldIndexDirectoryName } from './ignore'
import { listDirectoryChildrenShallow } from './walk'
import { clearSearchShards, readDirShard, writeDirShard, writeEt2Index, writeMeta, type FsidxFileIO } from './io'
import { buildFsidxEt2Index, isEt2IndexPath } from './et2-index'
import {
  addPathToTokenBuilder,
  builderToTokenShards,
  createTokenShardBuilder,
} from './search-shards'
import { writeTokenShard } from './io'
import { dirChildToEntry } from './dir-shard'
import type { FsidxDirChild, FsidxMeta } from './types'
import { extensionFromName } from '../mime-hint'

function rowsToChildren(rows: RawFileRow[]): FsidxDirChild[] {
  return rows.map((r) => ({
    name: r.name,
    kind: r.kind,
    extension: r.kind === 'file' ? extensionFromName(r.name) : undefined,
    size: r.size,
    lastModified: r.lastModified,
  }))
}

function childrenSignature(children: FsidxDirChild[]): string {
  return children
    .map((c) => `${c.kind}:${c.name}:${c.size ?? ''}:${c.lastModified ?? ''}`)
    .sort()
    .join('|')
}

/**
 * Walk the live folder and rewrite dir shards that differ. Rebuilds search + et2 at the end
 * if anything changed. Does not keep a full path map in RAM.
 */
export async function syncFsidxIncrementally(
  rootHandle: FileSystemDirectoryHandle,
  io: FsidxFileIO,
  meta: FsidxMeta,
  options?: {
    onProgress?: (scanned: number) => void
    shouldAbort?: () => boolean
  },
): Promise<{ meta: FsidxMeta; changed: boolean; vaultRoots: string[] }> {
  const vaultRoots = [...(meta.vaultRoots ?? [])]
  let scanned = 0
  let changed = false
  const et2Paths: string[] = []
  const searchBuilder = createTokenShardBuilder()
  let files = 0
  let directories = 1
  let maxDepth = 0

  const visit = async (dirHandle: FileSystemDirectoryHandle, prefix: string, depth: number) => {
    if (options?.shouldAbort?.()) throw new DOMException('Aborted', 'AbortError')
    maxDepth = Math.max(maxDepth, depth)
    const rows = await listDirectoryChildrenShallow(dirHandle, prefix, vaultRoots)
    scanned += rows.length
    options?.onProgress?.(scanned)

    const children = rowsToChildren(rows)
    const existing = await readDirShard(io, prefix)
    if (!existing || childrenSignature(existing.children) !== childrenSignature(children)) {
      await writeDirShard(io, { path: prefix, children })
      changed = true
    }

    for (const row of rows) {
      const childPath = row.relativePath
      if (row.kind === 'file') {
        files++
        if (isEt2IndexPath(childPath)) et2Paths.push(childPath)
        const entry = dirChildToEntry(prefix, {
          name: row.name,
          kind: 'file',
          extension: extensionFromName(row.name),
          size: row.size,
          lastModified: row.lastModified,
        })
        addPathToTokenBuilder(searchBuilder, entry.searchText, entry.path)
      } else {
        directories++
        const entry = dirChildToEntry(prefix, { name: row.name, kind: 'directory' })
        addPathToTokenBuilder(searchBuilder, entry.searchText, entry.path)
        if (vaultRoots.includes(childPath)) continue
        try {
          const sub = await dirHandle.getDirectoryHandle(row.name)
          if (await isVaultDirectory(sub)) continue
          if (!shouldIndexDirectoryName(row.name)) continue
          await visit(sub, childPath, depth + 1)
        } catch {
          /* missing */
        }
      }
    }
  }

  await visit(rootHandle, '', 0)

  const nextMeta: FsidxMeta = {
    ...meta,
    generation: meta.generation + 1,
    indexedAt: new Date().toISOString(),
    lastFullWalkAt: new Date().toISOString(),
    stats: {
      files,
      directories,
      totalBytes: meta.stats.totalBytes,
      maxDepth,
    },
    vaultRoots,
  }

  if (changed) {
    await clearSearchShards(io)
    for (const shard of builderToTokenShards(searchBuilder)) {
      await writeTokenShard(io, shard)
    }
    await writeEt2Index(io, buildFsidxEt2Index(et2Paths))
    await writeMeta(io, nextMeta)
  }

  return { meta: nextMeta, changed, vaultRoots }
}

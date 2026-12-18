import type { ManifestStats } from '../../types'
import type { RawFileRow } from '../build-manifest'
import { isVaultDirectory } from '../vault/vault-detect'
import { VAULT_MARKER_FILENAME } from '../vault/marker'
import { setVaultOpaqueOnDiskCount } from '../vault/vault-session'
import { extensionFromName } from '../mime-hint'
import { FSIDX_FORMAT, FSIDX_GENERATOR, SEARCH_FLUSH_EVERY } from './constants'
import { shouldIndexDirectoryName } from './ignore'
import { isEt2IndexPath, buildFsidxEt2Index } from './et2-index'
import {
  type FsidxFileIO,
  writeDirShard,
  writeMeta,
  readMeta,
  writeTokenShard,
  writeEt2Index,
  readTokenShard,
  clearJournal,
  clearSearchShards,
} from './io'
import {
  addPathToTokenBuilder,
  builderToTokenShards,
  createTokenShardBuilder,
  mergeTokenShard,
  type TokenShardBuilder,
} from './search-shards'
import { buildSearchText } from '../build-manifest'
import { ET2_BOARD_SEARCH_TAGS, isEt2JsonPath } from '../et2/et2-board-paths'
import type { FsidxDirChild, FsidxDirShard, FsidxMeta } from './types'
import { inferRBaseRootsFromMarkerEntries } from '../r-base/rbase-roots'
import { inferVaultRootsFromMarkerEntries } from '../vault/vault-paths'

const WALK_YIELD_EVERY = 400

export type FsidxWalkProgress = {
  scanned: number
  stats: ManifestStats
}

export type FsidxWalkCallbacks = {
  onProgress?: (p: FsidxWalkProgress) => void
  onDirWritten?: (shard: FsidxDirShard) => void
  shouldAbort?: () => boolean
  /** Bestehende .fsidx-Shards behalten (Fortsetzung nach abgebrochenem Walk). */
  resume?: boolean
}

async function absorbVault(
  relativePath: string,
  dirHandle: FileSystemDirectoryHandle,
  vaultRoots: string[],
): Promise<FsidxDirChild[]> {
  if (!vaultRoots.includes(relativePath)) vaultRoots.push(relativePath)
  let opaqueCount = 0
  const children: FsidxDirChild[] = []
  for await (const [name, child] of dirHandle.entries()) {
    if (name !== VAULT_MARKER_FILENAME) opaqueCount++
    if (name === VAULT_MARKER_FILENAME && child.kind === 'file') {
      try {
        const file = await child.getFile()
        children.push({
          name,
          kind: 'file',
          extension: extensionFromName(name),
          size: file.size,
          lastModified: file.lastModified,
        })
      } catch {
        children.push({ name, kind: 'file', extension: extensionFromName(name) })
      }
    }
  }
  setVaultOpaqueOnDiskCount(relativePath, opaqueCount)
  return children
}

function childSearchBlob(parent: string, child: FsidxDirChild): string {
  const path = parent ? `${parent}/${child.name}` : child.name
  return buildSearchText({
    name: child.name,
    path,
    extension: child.extension,
    kind: child.kind,
    extra: child.kind === 'file' && isEt2JsonPath(path) ? ET2_BOARD_SEARCH_TAGS : undefined,
  })
}

async function flushSearchBuilder(io: FsidxFileIO, builder: TokenShardBuilder): Promise<void> {
  const shards = builderToTokenShards(builder)
  for (const shard of shards) {
    const existing = await readTokenShard(io, shard.key)
    const merged = existing ? mergeTokenShard(existing, shard) : shard
    await writeTokenShard(io, merged)
  }
  builder.clear()
}

export async function writeWalkMetaCheckpoint(
  io: FsidxFileIO,
  rootName: string,
  stats: ManifestStats,
  vaultRoots: string[],
  prior?: FsidxMeta | null,
): Promise<void> {
  await writeMeta(io, {
    format: FSIDX_FORMAT,
    generator: FSIDX_GENERATOR,
    rootName,
    generation: prior?.generation ?? Date.now(),
    indexedAt: prior?.indexedAt ?? new Date().toISOString(),
    lastFullWalkAt: prior?.lastFullWalkAt ?? new Date().toISOString(),
    stats,
    vaultRoots,
    rbaseRoots: prior?.rbaseRoots,
    indexIncomplete: true,
  })
}

export async function walkDirectoryToFsidx(
  rootHandle: FileSystemDirectoryHandle,
  io: FsidxFileIO,
  callbacks: FsidxWalkCallbacks = {},
): Promise<{ meta: FsidxMeta; vaultRoots: string[]; rbaseRoots: string[] }> {
  const priorMeta = callbacks.resume ? ((await readMeta(io)) ?? undefined) : undefined
  if (!callbacks.resume) {
    await clearSearchShards(io)
  }
  const vaultRoots: string[] = []
  const rbaseMarkerPaths: string[] = []
  const et2Paths: string[] = []
  const searchBuilder = createTokenShardBuilder()
  const stats: ManifestStats = { files: 0, directories: 1, totalBytes: 0, maxDepth: 0 }
  let scanned = 0
  let sinceYield = 0
  let sinceSearchFlush = 0

  const abortIfNeeded = () => {
    if (callbacks.shouldAbort?.()) throw new DOMException('Aborted', 'AbortError')
  }

  const note = async (child: FsidxDirChild, parent: string, depth: number) => {
    scanned++
    sinceYield++
    sinceSearchFlush++
    stats.maxDepth = Math.max(stats.maxDepth, depth)
    if (child.kind === 'file') {
      stats.files++
      stats.totalBytes += child.size ?? 0
      const path = parent ? `${parent}/${child.name}` : child.name
      if (isEt2IndexPath(path)) et2Paths.push(path)
      addPathToTokenBuilder(searchBuilder, childSearchBlob(parent, child), path)
    } else if (parent || child.name) {
      stats.directories++
      const path = parent ? `${parent}/${child.name}` : child.name
      addPathToTokenBuilder(searchBuilder, childSearchBlob(parent, child), path)
    }
    if (sinceSearchFlush >= SEARCH_FLUSH_EVERY) {
      sinceSearchFlush = 0
      await flushSearchBuilder(io, searchBuilder)
    }
    if (sinceYield >= WALK_YIELD_EVERY) {
      sinceYield = 0
      callbacks.onProgress?.({ scanned, stats: { ...stats } })
      await new Promise((r) => setTimeout(r, 0))
    }
  }

  const visit = async (
    dirHandle: FileSystemDirectoryHandle,
    prefix: string,
    depth: number,
  ): Promise<FsidxDirChild[]> => {
    abortIfNeeded()
    if (prefix === '' && (await isVaultDirectory(dirHandle))) {
      const kids = await absorbVault('', dirHandle, vaultRoots)
      for (const k of kids) await note(k, '', 1)
      const shard: FsidxDirShard = { path: '', children: kids }
      await writeDirShard(io, shard)
      callbacks.onDirWritten?.(shard)
      return kids
    }

    const children: FsidxDirChild[] = []
    const dirChildren: { name: string; handle: FileSystemDirectoryHandle }[] = []

    for await (const [name, child] of dirHandle.entries()) {
      abortIfNeeded()
      if (child.kind === 'directory' && !shouldIndexDirectoryName(name)) continue
      const relativePath = prefix ? `${prefix}/${name}` : name

      if (child.kind === 'directory') {
        if (await isVaultDirectory(child)) {
          const vaultKids = await absorbVault(relativePath, child, vaultRoots)
          const vaultShard: FsidxDirShard = { path: relativePath, children: vaultKids }
          await writeDirShard(io, vaultShard)
          callbacks.onDirWritten?.(vaultShard)
          for (const k of vaultKids) await note(k, relativePath, depth + 2)
          children.push({
            name,
            kind: 'directory',
            hasSubdirs: vaultKids.some((k) => k.kind === 'directory'),
          })
          await note(children[children.length - 1]!, prefix, depth + 1)
          continue
        }
        children.push({ name, kind: 'directory' })
        dirChildren.push({ name, handle: child })
      } else {
        children.push({
          name,
          kind: 'file',
          extension: extensionFromName(name),
        })
        if (name.endsWith('r-base.project.json') || name === 'r-base.project.json') {
          rbaseMarkerPaths.push(relativePath)
        }
        if (name === '.fsidx-vault.json' || name.endsWith('/.fsidx-vault.json')) {
          /* vault marker files also appear in non-vault listing rarely */
        }
      }
    }

    for (const d of dirChildren) {
      const childPath = prefix ? `${prefix}/${d.name}` : d.name
      const grandKids = await visit(d.handle, childPath, depth + 1)
      const item = children.find((c) => c.name === d.name && c.kind === 'directory')
      if (item) item.hasSubdirs = grandKids.some((k) => k.kind === 'directory')
      await note(item ?? { name: d.name, kind: 'directory' }, prefix, depth + 1)
    }

    for (const c of children) {
      if (c.kind === 'file') await note(c, prefix, depth + 1)
    }

    const shard: FsidxDirShard = { path: prefix, children }
    await writeDirShard(io, shard)
    callbacks.onDirWritten?.(shard)
    return children
  }

  await visit(rootHandle, '', 0)
  await flushSearchBuilder(io, searchBuilder)
  await clearJournal(io)

  const vaultFromMarkers = inferVaultRootsFromMarkerEntries(
    /* markers live in dir shards; vaultRoots already collected */ [],
  )
  for (const v of vaultFromMarkers) {
    if (!vaultRoots.includes(v)) vaultRoots.push(v)
  }
  const rbaseRoots = inferRBaseRootsFromMarkerEntries(rbaseMarkerPaths)

  const now = new Date().toISOString()
  const meta: FsidxMeta = {
    format: FSIDX_FORMAT,
    generator: FSIDX_GENERATOR,
    rootName: rootHandle.name,
    generation: priorMeta?.generation ?? Date.now(),
    indexedAt: now,
    lastFullWalkAt: now,
    stats,
    vaultRoots,
    rbaseRoots,
    indexIncomplete: false,
  }
  await writeEt2Index(io, buildFsidxEt2Index(et2Paths))
  await writeMeta(io, meta)
  callbacks.onProgress?.({ scanned, stats })
  return { meta, vaultRoots, rbaseRoots }
}

/** Shallow listing without caching file handles. */
export async function listDirectoryChildrenShallow(
  dirHandle: FileSystemDirectoryHandle,
  prefix: string,
  vaultRoots: string[],
): Promise<RawFileRow[]> {
  const rows: RawFileRow[] = []
  if (prefix === '' && (await isVaultDirectory(dirHandle))) {
    const kids = await absorbVault('', dirHandle, vaultRoots)
    for (const k of kids) {
      rows.push({
        relativePath: k.name,
        name: k.name,
        kind: k.kind,
        size: k.size,
        lastModified: k.lastModified,
      })
    }
    return rows
  }
  for await (const [name, child] of dirHandle.entries()) {
    if (child.kind === 'directory' && !shouldIndexDirectoryName(name)) continue
    const relativePath = prefix ? `${prefix}/${name}` : name
    if (child.kind === 'directory') {
      if (await isVaultDirectory(child)) {
        if (!vaultRoots.includes(relativePath)) vaultRoots.push(relativePath)
        rows.push({ relativePath, name, kind: 'directory' })
        continue
      }
      rows.push({ relativePath, name, kind: 'directory' })
    } else {
      rows.push({ relativePath, name, kind: 'file' })
    }
  }
  return rows
}

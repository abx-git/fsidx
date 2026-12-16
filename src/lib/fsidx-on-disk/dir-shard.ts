import type { IndexEntry } from '../../types'
import { buildSearchText } from '../build-manifest'
import { ET2_BOARD_SEARCH_TAGS, isEt2JsonPath } from '../et2/et2-board-paths'
import { extensionFromName } from '../mime-hint'
import { entryIdForPath, joinRelative, parentPathOf, pathDepth } from './entry-id'
import type { FsidxDirChild, FsidxDirShard } from './types'

export function emptyDirShard(path: string): FsidxDirShard {
  return { path, children: [] }
}

export function groupRowsIntoDirShards(
  rows: { relativePath: string; name: string; kind: 'file' | 'directory'; size?: number; lastModified?: number }[],
): Map<string, FsidxDirChild[]> {
  const byParent = new Map<string, FsidxDirChild[]>()
  const subdirOf = new Set<string>()

  for (const row of rows) {
    const parent = parentPathOf(row.relativePath)
    const child: FsidxDirChild = {
      name: row.name,
      kind: row.kind,
      extension: row.kind === 'file' ? extensionFromName(row.name) : undefined,
      size: row.size,
      lastModified: row.lastModified,
    }
    const list = byParent.get(parent)
    if (list) list.push(child)
    else byParent.set(parent, [child])
    if (row.kind === 'directory') subdirOf.add(parent)
  }

  for (const [parent, children] of byParent) {
    for (const child of children) {
      if (child.kind !== 'directory') continue
      const childPath = joinRelative(parent, child.name)
      child.hasSubdirs = byParent.get(childPath)?.some((c) => c.kind === 'directory') ?? false
    }
  }

  return byParent
}

export function dirChildToEntry(parentPath: string, child: FsidxDirChild): IndexEntry {
  const path = joinRelative(parentPath, child.name)
  const ext = child.extension ?? (child.kind === 'file' ? extensionFromName(child.name) : undefined)
  return {
    id: entryIdForPath(path),
    kind: child.kind,
    name: child.name,
    path,
    parentPath,
    depth: pathDepth(path),
    extension: ext,
    size: child.size,
    lastModified: child.lastModified,
    hasSubdirs: child.hasSubdirs,
    searchText: buildSearchText({
      name: child.name,
      path,
      extension: ext,
      kind: child.kind,
      extra: child.kind === 'file' && isEt2JsonPath(path) ? ET2_BOARD_SEARCH_TAGS : undefined,
    }),
  }
}

export function shardToEntries(shard: FsidxDirShard): IndexEntry[] {
  return shard.children.map((c) => dirChildToEntry(shard.path, c))
}

export function applyReplaceDir(
  shards: Map<string, FsidxDirChild[]>,
  path: string,
  children: FsidxDirChild[],
): void {
  shards.set(path, children)
}

export function applyAddChild(
  shards: Map<string, FsidxDirChild[]>,
  parent: string,
  child: FsidxDirChild,
): void {
  const list = shards.get(parent) ?? []
  const idx = list.findIndex((c) => c.name === child.name)
  if (idx >= 0) list[idx] = child
  else list.push(child)
  shards.set(parent, list)
  if (child.kind === 'directory') {
    const parentEntry = list
    for (const c of parentEntry) {
      if (c.name === child.name) continue
    }
    markHasSubdirs(shards, parent)
  }
}

export function applyRemoveChild(
  shards: Map<string, FsidxDirChild[]>,
  parent: string,
  name: string,
): void {
  const list = shards.get(parent)
  if (!list) return
  shards.set(
    parent,
    list.filter((c) => c.name !== name),
  )
  markHasSubdirs(shards, parent)
}

function markHasSubdirs(shards: Map<string, FsidxDirChild[]>, parent: string): void {
  if (parent === '') return
  const grand = parentPathOf(parent)
  const name = parent.includes('/') ? parent.slice(parent.lastIndexOf('/') + 1) : parent
  const siblings = shards.get(grand)
  if (!siblings) return
  const me = siblings.find((c) => c.name === name && c.kind === 'directory')
  if (me) me.hasSubdirs = (shards.get(parent) ?? []).some((c) => c.kind === 'directory')
}

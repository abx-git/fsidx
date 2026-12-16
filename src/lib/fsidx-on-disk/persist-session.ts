import type { FileIndexManifest, IndexNode } from '../../types'
import type { PersistedWorkspaceSession } from '../workspace-persist'
import { rebuildManifestTreeFromEntries } from '../manifest-sync-tree'
import type { FsidxMeta } from './types'

export type SlimWorkspaceIndex = {
  rootName: string
  generation: number
  indexedAt: string
  onDisk: true
  stats: FileIndexManifest['stats']
}

function emptyRoot(rootName: string): IndexNode {
  return {
    id: 'root',
    kind: 'directory',
    name: rootName,
    path: '',
    depth: 0,
    children: [],
  }
}

/** Drop nested tree from IDB — always rebuild from entries on load. */
export function stripTreeForPersist(manifest: FileIndexManifest): FileIndexManifest {
  return {
    ...manifest,
    tree: emptyRoot(manifest.rootName),
  }
}

export function stubManifestFromSlim(slim: SlimWorkspaceIndex): FileIndexManifest {
  return {
    version: 1,
    indexedAt: slim.indexedAt,
    rootName: slim.rootName,
    stats: slim.stats,
    tree: emptyRoot(slim.rootName),
    entries: [],
  }
}

export function slimFromMeta(meta: FsidxMeta): SlimWorkspaceIndex {
  return {
    rootName: meta.rootName,
    generation: meta.generation,
    indexedAt: meta.indexedAt,
    onDisk: true,
    stats: meta.stats,
  }
}

export function isOnDiskSession(session: PersistedWorkspaceSession): boolean {
  return Boolean(session.slim?.onDisk)
}

export function restoreManifestFromSession(session: PersistedWorkspaceSession): FileIndexManifest {
  const raw = session.manifest
  if (!raw?.entries?.length && session.slim?.onDisk) {
    return stubManifestFromSlim(session.slim)
  }
  if (!raw) return stubManifestFromSlim(session.slim ?? {
    rootName: 'workspace',
    generation: 0,
    indexedAt: session.savedAt,
    onDisk: true,
    stats: { files: 0, directories: 1, totalBytes: 0, maxDepth: 0 },
  })
  if (!raw.tree?.children?.length && raw.entries.length > 0) {
    return rebuildManifestTreeFromEntries(raw)
  }
  return raw
}

import type { ManifestStats, NodeKind } from '../../types'

export type FsidxMeta = {
  format: 1
  generator: 'fsidx'
  rootName: string
  generation: number
  indexedAt: string
  lastFullWalkAt: string
  stats: ManifestStats
  vaultRoots?: string[]
  rbaseRoots?: string[]
  indexIncomplete?: boolean
  lock?: { owner: string; at: string }
}

export type FsidxDirChild = {
  name: string
  kind: NodeKind
  extension?: string
  size?: number
  lastModified?: number
  /** Directory: at least one subdirectory child. */
  hasSubdirs?: boolean
}

export type FsidxDirShard = {
  path: string
  children: FsidxDirChild[]
}

export type FsidxTokenShard = {
  key: string
  tokenToPaths: Record<string, string[]>
}

export type FsidxJournalOp =
  | { op: 'add'; parent: string; child: FsidxDirChild }
  | { op: 'remove'; parent: string; name: string }
  | { op: 'replaceDir'; path: string; children: FsidxDirChild[] }

export type FsidxEt2Index = {
  counts: Record<string, number>
  taskPaths: string[]
}

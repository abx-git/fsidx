import type { LucideIcon } from 'lucide-react'
import type { ComponentType, ReactElement } from 'react'
import type { FileSourceStore } from '../lib/file-sources'
import type { FileViewerKind } from '../lib/file-viewers'
import type { RawFileRow } from '../lib/build-manifest'

export type FsidxViewerPluginProps = {
  fileName: string
  filePath: string
  fileSources: FileSourceStore | null
  onClose: () => void
  showBackButton?: boolean
  fillHeight?: boolean
}

export type FsidxViewerPlugin = {
  id: string
  kind: FileViewerKind
  label: string
  /** Higher = preferred when multiple viewers match (checked before generic json). */
  defaultPriority: number
  matchesPath: (path: string) => boolean
  Viewer: ComponentType<FsidxViewerPluginProps>
}

export type FsidxCreateScopeContext = {
  parentPath: string
  fileSources: NonNullable<FileSourceStore>
  indexedPaths: string[]
  promptStem: (defaultStem: string) => string | null
  registerRow: (row: RawFileRow) => string | null
  navigateToParent: (parentPath: string) => void
  openCreated: (row: RawFileRow, entryId: string | null, viewerKind: FileViewerKind) => void
}

export type FsidxCreatePlugin = {
  id: string
  label: string
  title: string
  icon: LucideIcon
  defaultStem: string
  requiresWrite: true
  run: (ctx: FsidxCreateScopeContext) => Promise<void>
}

export type FsidxFilenamePlugin = {
  id: string
  matchesPath: (path: string) => boolean
  stemForPrompt: (fileName: string, filePath: string) => string
  resolveRenamed: (filePath: string, stemInput: string) => string
}

export type FsidxPlugin = {
  id: string
  name: string
  viewer?: FsidxViewerPlugin
  create?: FsidxCreatePlugin
  filename?: FsidxFilenamePlugin
}

export type FsidxViewerRenderResult = ReactElement | null
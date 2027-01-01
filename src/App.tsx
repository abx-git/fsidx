import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { findNodeByPath, type RawFileRow } from './lib/build-manifest'
import { defaultViewerForFile, type FileViewerKind } from './lib/file-viewers'
import {
  DIRECTORY_README_NAME,
  buildDefaultDirectoryReadme,
  directoryReadmePath,
  parentDirForReadmeFile,
} from './lib/directory-readme'
import { canWriteToStore, readTextFromStore, writeTextToStore } from './lib/file-sources'
import { isSidecarForIndexedFile, sidecarPathForFile } from './lib/sidecar'
import { Header } from './components/Header'
import { TskDetailPanel } from './components/et2/TskDetailPanel'
import { Et2AggregateTaskPanel } from './components/et2/Et2AggregateTaskPanel'
import { Et2NewTaskDialog } from './components/et2/Et2NewTaskDialog'
import { Et2MigrateDialog } from './components/et2/Et2MigrateDialog'
import { createEt2TaskOnDisk } from './lib/et2/create-task'
import {
  deleteEt2TaskFromBundle,
  indentEt2Task,
  moveEt2TaskSibling,
  nestEt2TaskUnder,
  reorderEt2TaskRelative,
  outdentEt2Task,
  reparentEt2Task,
} from './lib/et2/tasks-bundle'
import { DEFAULT_NEW_TASK_TITLE } from './lib/et2/constants'
import { Et2ReparentDialog } from './components/et2/Et2ReparentDialog'
import { createCsvInScope, createDirectoryInScope, createMarkdownInScope } from './lib/create-workspace'
import { CREATE_FILENAME_STEM, fileStemForPrompt, resolveRenamedFileName } from './lib/filename-prompt'
import { readClipboardAsFile } from './lib/clipboard-paste'
import { rangeSelectIds } from './lib/list-selection'
import { uploadFilesToScope } from './lib/upload-files-scope'
import { createVaultFolderInScope } from './lib/vault/create-vault-folder'
import { closeVaultInSession, unlockVaultAndMergeIndex } from './lib/vault/vault-refresh'
import { lockAllVaults } from './lib/vault/vault-session'
import { VaultCreateDialog, type VaultCreateFormValues } from './components/vault/VaultCreateDialog'
import { VaultUnlockDialog } from './components/vault/VaultUnlockDialog'
import { deriveVaultKeyFromPassword } from './lib/vault/crypto'
import { parseVaultMarker } from './lib/vault/marker'
import { vaultMarkerPathForRoot } from './lib/vault/vault-paths'
import { deletePathFromStore } from './lib/delete-workspace'
import {
  moveDirectoryInStore,
  moveFileInStore,
  normalizeRenameDirectoryNameInput,
  pathIsUnderDir,
  remapSubtreePath,
  renameDirectoryInStore,
  renameFileInStore,
  resolveMoveFilePath,
} from './lib/move-workspace'
import { isTskJsonPath } from './lib/et2/tsk-paths'
import {
  isBundledTaskRef,
  isTaskFilePath,
  makeBundledTaskRef,
  taskRefFromPath,
} from './lib/et2/paths'
import { workspaceHasLegacyEt2 } from './lib/et2/is-et2-internal'
import { buildEt2TaskCountIndex } from './lib/et2/scan-folder-tasks'
import { sanitizeScopePath } from './lib/scope-sanitize'
import { mergeWorkspaceSpecialRoots } from './lib/workspace-special-roots'
import { LegacyTaskNotice } from './components/et2/LegacyTaskNotice'
import { taskContainerDir } from './lib/workspace-scope'
import { looksLikeOpaqueId } from './lib/et2/display-title'
import { useEt2TaskSummaries } from './hooks/useEt2TaskSummaries'
import { useEt2TaskEditor } from './hooks/useEt2TaskEditor'
import { useEt2Autosave } from './hooks/useEt2Autosave'
import { useTskFile } from './hooks/useTskFile'
import { useLinkFile } from './hooks/useLinkFile'
import { LinkDetailPanel } from './components/link/LinkDetailPanel'
import { LinkCreateDialog, type LinkCreateResult } from './components/link/LinkCreateDialog'
import { DrawioDetailPanel } from './components/drawio/DrawioDetailPanel'
import { E2DetailPanel } from './components/e2/E2DetailPanel'
import { Et2DetailPanel } from './components/et2/Et2DetailPanel'
import { RBaseDetailPanel } from './components/r-base/RBaseDetailPanel'
import { FsmapEmbed } from './components/fsmap/FsmapEmbed'
import { RBaseEmbed } from './components/r-base/RBaseEmbed'
import {
  createRBaseDatasetInScope,
  createRBaseWorkspaceAtScope,
  projectConfigPathForScope,
  suggestNextLocId,
} from './lib/r-base/create-r-base-workspace'
import {
  isRBaseTechnicalEntryPath,
  mergeRBaseRootLists,
  scopeRBaseRoot,
} from './lib/r-base/rbase-roots'
import { isLinkJsonPath } from './lib/link/link-paths'
import { isDrawioPath } from './lib/drawio'
import { createDrawioInScope } from './lib/drawio/create-drawio'
import { useDrawioFile } from './hooks/useDrawioFile'
import { isE2JsonPath } from './lib/e2/e2-board-paths'
import { isRBaseIndexedPath } from './lib/r-base/r-base-paths'
import { useRBaseFile } from './hooks/useRBaseFile'
import { createE2BoardInScope } from './lib/e2/create-e2-board'
import { getCreatePlugins } from './plugins/registry'
import { openE2EditorTab } from './lib/e2/e2-editor-tab'
import { subscribeE2Saved } from './lib/e2/e2-save-broadcast'
import { useE2File } from './hooks/useE2File'
import { isEt2JsonPath } from './lib/et2/et2-board-paths'
import { createEt2BoardInScope } from './lib/et2/create-et2-board'
import { openEt2EditorTab } from './lib/et2/et2-editor-tab'
import { subscribeEt2Saved } from './lib/et2/et2-save-broadcast'
import { useEt2File } from './hooks/useEt2File'
import {
  createNewLinkFile,
  tryOpenLinkTabFromPath,
  writeLinkFileToStore,
} from './lib/link/link-file'
import type { FsidxLinkFile } from './types/link-file'
import { TreeNav } from './components/TreeNav'
import { FileBrowser } from './components/FileBrowser'
import { useGitClient } from './hooks/useGitClient'
import { GitDiffViewer } from './components/git/GitDiffViewer'
import { DetailPanel } from './components/DetailPanel'
import { MobileDetailBar } from './components/MobileDetailBar'
import { IndexStatusBar } from './components/IndexStatusBar'
import { Welcome } from './components/Welcome'
import { MetadataEditor } from './components/MetadataEditor'
import { FileViewerRouter } from './components/viewers/FileViewerRouter'
import {
  FileContextMenu,
  type ContextMenuTarget,
} from './components/FileContextMenu'
import { useFileIndex } from './hooks/useFileIndex'
import { isActiveIndexSearch } from './lib/index-search-ui'
import { useViewerPanelPinned } from './hooks/useViewerPanelPinned'
import { useDetailMetadataVisible } from './hooks/useDetailMetadataVisible'
import { useViewerSidebarLayout } from './hooks/useViewerSidebarLayout'
import { useWorkspaceBookmarks } from './hooks/useWorkspaceBookmarks'
import { useFolderBookmarks } from './hooks/useFolderBookmarks'
import type { WorkspaceBookmark } from './lib/bookmarks'
import type { FolderBookmark } from './lib/folder-bookmarks'
import {
  clampSidebarWidthForGrid,
  maxSidebarWidthForGrid,
} from './lib/main-grid-layout'
import { useTreePanelLayout } from './hooks/useTreePanelLayout'
import { TreeResizeHandle } from './components/TreeResizeHandle'
import { SidePanelToggle } from './components/SidePanelToggle'
import { clearMarkdownDrafts, useMarkdownDocument } from './hooks/useMarkdownDocument'
import { clearHtmlDrafts, useHtmlDocument } from './hooks/useHtmlDocument'
import { clearCsvDrafts, useCsvDocument } from './hooks/useCsvDocument'
import {
  isFsmapEmbedDisabledForRoot,
  toggleFsmapEmbedDisabled,
} from './lib/fsmap/fsmap-embed-prefs'
import { createFsmapWorkspaceAtScope } from './lib/fsmap/create-fsmap-workspace'
import type { FsmapBasemapChoice } from './lib/fsmap/fsmap-basemap-options'
import {
  primaryGpkgNameForProjectDir,
  scopeFsmapRoot,
  sidecarPathInScope,
} from './lib/fsmap/fsmap-paths'
import {
  isRBaseEmbedDisabledForRoot,
  toggleRBaseEmbedDisabled,
} from './lib/r-base/rbase-embed-prefs'
import { clearSidecarDrafts, useSidecarMetadata } from './hooks/useSidecarMetadata'
import { WorkspaceConnectionBanner } from './components/WorkspaceConnectionBanner'
import { PwaUpdateBanner } from './components/PwaUpdateBanner'
import {
  HeavyPreviewConfirmDialog,
  type HeavyPreviewConfirmRequest,
} from './components/HeavyPreviewConfirmDialog'
import { shouldConfirmHeavyPreview } from './lib/heavy-preview'
import { formatScopeLabel, getWorkspaceConnectionState } from './lib/workspace-connection'

type FileViewState = {
  viewer: FileViewerKind
  path: string
  name: string
  id: string
  size?: number
}

function filePreviewMatchesEntry(
  fileView: FileViewState | null,
  entry: { id: string; path: string; extension?: string },
): boolean {
  if (!fileView || fileView.id !== entry.id || fileView.path !== entry.path) return false
  if (isTskJsonPath(entry.path) || isTaskFilePath(entry.path) || isDrawioPath(entry.path)) {
    return false
  }
  let expected: FileViewerKind
  if (isE2JsonPath(entry.path)) expected = 'e2-board'
  else if (isEt2JsonPath(entry.path)) expected = 'et2-board'
  else if (isRBaseIndexedPath(entry.path)) expected = 'r-base'
  else expected = defaultViewerForFile(entry.path, entry.extension)
  if (expected === 'link') return fileView.viewer === 'link'
  return fileView.viewer === expected
}

function App() {
  const fallbackInputRef = useRef<HTMLInputElement>(null)
  const importInputRef = useRef<HTMLInputElement>(null)
  const [fileView, setFileView] = useState<{
    viewer: FileViewerKind
    path: string
    name: string
    id: string
    size?: number
  } | null>(null)
  const [gitDiffView, setGitDiffView] = useState<{
    path: string
    name: string
    id: string
  } | null>(null)
  const [metadataTarget, setMetadataTarget] = useState<{
    path: string
    name: string
    id: string
  } | null>(null)
  const [contextMenu, setContextMenu] = useState<ContextMenuTarget | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [showEt2DotFiles, setShowEt2DotFiles] = useState(false)
  const [et2MigrateOpen, setEt2MigrateOpen] = useState(false)
  const [selectedTskTaskRef, setSelectedTskTaskRef] = useState<string | null>(null)
  const [newEt2TaskRequest, setNewEt2TaskRequest] = useState<{ dirPath: string } | null>(null)
  const [reparentTaskId, setReparentTaskId] = useState<string | null>(null)
  const [titleFocusTick, setTitleFocusTick] = useState(0)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set())
  const selectionAnchorRef = useRef<string | null>(null)
  const [selectionRevision, setSelectionRevision] = useState(0)
  const [preferFileDetails, setPreferFileDetails] = useState(false)
  const prevSelectedIdForDetailsRef = useRef<string | null>(null)

  const {
    manifest,
    manifestIndexes,
    fileSources,
    progress,
    currentPath,
    setCurrentPath,
    currentNode,
    selectedId,
    setSelectedId: setSelectedIdRaw,
    selectedNode,
    searchQuery,
    setSearchQuery,
    searchTasksOnly,
    setSearchTasksOnly,
    registerTaskSearchTitles,
    searchResults,
    indexFromPicker,
    indexFromDirectoryHandle,
    indexFromFileList,
    loadManifestJson,
    clearIndex,
    supportsFsPicker,
    indexedFilePaths,
    hasSidecar,
    registerSidecarFile,
    removeIndexedPath,
    moveIndexedFile,
    moveIndexedDirectory,
    sessionReady,
    needsFolderReconnect,
    reconnectLastFolder,
    setFileSources,
    replaceManifest,
    refreshCurrentScope,
    indexMode,
    ensureDirLoaded,
    onDiskWarning,
    et2TaskCountByDir: et2TaskCountByDirFromDisk,
    et2TaskPaths,
    sourceKind,
    runFullTextBackfill,
    canRunFullTextBackfill,
  } = useFileIndex()

  const gitClient = useGitClient(fileSources, manifest?.rootName ?? 'Workspace')

  const workspaceSpecialRoots = useMemo(
    () =>
      mergeWorkspaceSpecialRoots(
        manifest?.entries.map((e) => e.path) ?? [],
        fileSources ?? undefined,
      ),
    [manifest, fileSources],
  )

  const [scopeRefreshing, setScopeRefreshing] = useState(false)
  const handleRefreshScope = useCallback(() => {
    if (!fileSources) return
    setScopeRefreshing(true)
    void refreshCurrentScope().finally(() => setScopeRefreshing(false))
  }, [fileSources, refreshCurrentScope])

  const rbaseMutateDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const handleRBaseHostMutated = useCallback(() => {
    if (rbaseMutateDebounceRef.current) clearTimeout(rbaseMutateDebounceRef.current)
    rbaseMutateDebounceRef.current = setTimeout(() => {
      rbaseMutateDebounceRef.current = null
      handleRefreshScope()
    }, 600)
  }, [handleRefreshScope])

  const handleFsmapHostMutated = useCallback(
    (reason?: string) => {
      if (reason === 'basemap' || reason === 'projection') return
      handleRBaseHostMutated()
    },
    [handleRBaseHostMutated],
  )

  const embeddedRBaseRoot = useMemo(() => {
    const roots = workspaceSpecialRoots.rbaseRoots
    if (!roots.length) return null
    const norm = currentPath.replace(/\\/g, '/')
    const scoped = scopeRBaseRoot(norm, roots)
    if (scoped === null) return null
    if (isRBaseEmbedDisabledForRoot(scoped, fileSources?.rbaseEmbedDisabledRoots)) return null
    return norm === scoped ? scoped : null
  }, [currentPath, workspaceSpecialRoots.rbaseRoots, fileSources?.rbaseEmbedDisabledRoots])

  const embeddedFsmapRoot = useMemo(() => {
    const roots = workspaceSpecialRoots.fsmapRoots
    if (!roots.length) return null
    const norm = currentPath.replace(/\\/g, '/')
    const scoped = scopeFsmapRoot(norm, roots)
    if (scoped === null) return null
    if (isFsmapEmbedDisabledForRoot(scoped, fileSources?.fsmapEmbedDisabledRoots)) return null
    return norm === scoped ? scoped : null
  }, [currentPath, workspaceSpecialRoots.fsmapRoots, fileSources?.fsmapEmbedDisabledRoots])

  const fsmapGpkgFileName = useMemo(() => {
    if (embeddedFsmapRoot === null || !manifest) return 'lageplan.gpkg'
    const paths = manifest.entries.map((e) => e.path)
    return primaryGpkgNameForProjectDir(embeddedFsmapRoot, paths) ?? 'lageplan.gpkg'
  }, [embeddedFsmapRoot, manifest])

  const handleSetRBaseEmbedEnabled = useCallback((workspaceRoot: string, enabled: boolean) => {
    setFileSources((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        rbaseEmbedDisabledRoots: toggleRBaseEmbedDisabled(
          prev.rbaseEmbedDisabledRoots,
          workspaceRoot,
          !enabled,
        ),
      }
    })
  }, [])

  const handleSetFsmapEmbedEnabled = useCallback((workspaceRoot: string, enabled: boolean) => {
    setFileSources((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        fsmapEmbedDisabledRoots: toggleFsmapEmbedDisabled(
          prev.fsmapEmbedDisabledRoots,
          workspaceRoot,
          !enabled,
        ),
      }
    })
  }, [])

  const browserEntries = useMemo(() => {
    if (!manifest) return []
    const roots = new Set(workspaceSpecialRoots.rbaseRoots)
    if (!roots.size) return manifest.entries
    return manifest.entries.filter((e) => !isRBaseTechnicalEntryPath(e.path, roots))
  }, [manifest, workspaceSpecialRoots.rbaseRoots])

  const setSelectedId = useCallback(
    (id: string | null) => {
      setSelectedIdRaw(id)
      setSelectedIds(id ? new Set([id]) : new Set())
      if (id) selectionAnchorRef.current = id
    },
    [setSelectedIdRaw],
  )

  const applyListSelection = useCallback(
    (ids: Set<string>, primary: string) => {
      setSelectedIds(ids)
      setSelectedIdRaw(primary)
      selectionAnchorRef.current = primary
    },
    [setSelectedIdRaw],
  )

  const [vaultUnlockTarget, setVaultUnlockTarget] = useState<string | null>(null)
  const [vaultUnlockPasswordHint, setVaultUnlockPasswordHint] = useState<string | null>(null)
  const [vaultCreateParentPath, setVaultCreateParentPath] = useState<string | null>(null)
  const [vaultUiTick, setVaultUiTick] = useState(0)
  void vaultUiTick

  const { pinned: viewerPinned, setPinned: setViewerPinned } = useViewerPanelPinned()
  const { visible: detailMetadataVisible, setVisible: setDetailMetadataVisible } =
    useDetailMetadataVisible()
  const {
    widthPx: sidebarWidthPx,
    setWidthPx: setSidebarWidthPx,
    sidebarCollapsed,
    toggleSidebarCollapsed,
    minWidth: sidebarMinWidth,
    maxWidth: sidebarMaxWidth,
    maxWidthForDrawio,
  } = useViewerSidebarLayout()
  const {
    treeWidthPx,
    setTreeWidthPx,
    treeCollapsed,
    toggleTreeCollapsed,
    minTreeWidth,
    maxTreeWidth,
  } = useTreePanelLayout()
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1280,
  )
  const [drawioDetailFullscreen, setDrawioDetailFullscreen] = useState(false)
  const [drawioSaving, setDrawioSaving] = useState(false)
  const [drawioSaveError, setDrawioSaveError] = useState<string | null>(null)
  const drawioSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [e2DetailFullscreen, setE2DetailFullscreen] = useState(false)
  const [et2DetailFullscreen, setEt2DetailFullscreen] = useState(false)
  const [heavyPreviewConfirm, setHeavyPreviewConfirm] =
    useState<HeavyPreviewConfirmRequest | null>(null)
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false)

  const {
    bookmarks,
    toggleBookmark,
    isBookmarked,
    removeBookmark,
  } = useWorkspaceBookmarks(manifest?.rootName)

  const {
    folderBookmarks,
    addFolderBookmark,
    removeFolderBookmarkById,
    resolveFolderBookmarkHandle,
  } = useFolderBookmarks()

  const selectedEntryPath =
    selectedNode?.kind === 'file' ? selectedNode.path : null

  const scopePathNorm = useMemo(
    () => currentPath.replace(/\\/g, '/').replace(/^\/+/, ''),
    [currentPath],
  )

  const scopeBookmarked = isBookmarked(scopePathNorm, 'scope')

  const handleToggleScopeBookmark = useCallback(() => {
    toggleBookmark(scopePathNorm, 'scope')
  }, [scopePathNorm, toggleBookmark])

  const sidecarExists = metadataTarget
    ? hasSidecar(metadataTarget.path)
    : false

  const sidecar = useSidecarMetadata(
    metadataTarget?.path ?? null,
    metadataTarget?.name ?? '',
    fileSources,
    sidecarExists,
  )

  const canWrite = canWriteToStore(fileSources)
  const connectionState = getWorkspaceConnectionState(fileSources)

  const registerFileViewPersisted = useCallback(
    (stats: { size: number; lastModified: number }) => {
      if (!fileView || (fileView.viewer !== 'markdown' && fileView.viewer !== 'html')) return
      const name = fileView.path.split('/').pop() ?? fileView.name
      registerSidecarFile({
        relativePath: fileView.path,
        name,
        kind: 'file',
        size: stats.size,
        lastModified: stats.lastModified,
      })
    },
    [fileView, registerSidecarFile],
  )

  const markdown = useMarkdownDocument(
    fileView?.viewer === 'markdown' ? fileView.path : null,
    fileSources,
    {
      autosave: canWrite,
      onPersisted: registerFileViewPersisted,
      selectionRevision,
    },
  )

  const htmlDoc = useHtmlDocument(
    fileView?.viewer === 'html' ? fileView.path : null,
    fileSources,
    {
      autosave: canWrite,
      onPersisted: registerFileViewPersisted,
      selectionRevision,
    },
  )

  const csvDoc = useCsvDocument(fileView?.viewer === 'csv' ? fileView.path : null, fileSources, {
    autosave: canWrite,
    onPersisted: registerFileViewPersisted,
    selectionRevision,
  })

  const indexedPathList = useMemo(() => {
    const fromManifest = manifest
      ? manifest.entries.filter((e) => e.kind === 'file').map((e) => e.path)
      : []
    if (indexMode === 'paged') {
      return [...new Set([...fromManifest, ...et2TaskPaths])]
    }
    return fromManifest
  }, [manifest, indexMode, et2TaskPaths])

  const et2TaskCountByDir = useMemo(() => {
    if (indexMode === 'paged' && et2TaskCountByDirFromDisk.size > 0) {
      return et2TaskCountByDirFromDisk
    }
    return buildEt2TaskCountIndex(indexedPathList)
  }, [indexMode, et2TaskCountByDirFromDisk, indexedPathList])

  const hasLegacyEt2 = useMemo(
    () =>
      workspaceHasLegacyEt2(
        indexMode === 'paged' ? et2TaskPaths : (manifest?.entries.map((e) => e.path) ?? []),
      ),
    [manifest, indexMode, et2TaskPaths],
  )

  useEffect(() => {
    if (!hasLegacyEt2) setShowEt2DotFiles(false)
  }, [hasLegacyEt2])

  const [aggregateTasksDir, setAggregateTasksDir] = useState<string | null>(null)

  const et2Tasks = useEt2TaskSummaries(indexedPathList, currentPath, fileSources)
  const aggregateEt2Tasks = useEt2TaskSummaries(
    indexedPathList,
    aggregateTasksDir ?? currentPath,
    fileSources,
    aggregateTasksDir !== null,
  )

  useEffect(() => {
    const titles = new Map<string, string>()
    for (const t of et2Tasks.tasks) titles.set(t.relativePath, t.title)
    registerTaskSearchTitles(titles)
  }, [et2Tasks.tasks, registerTaskSearchTitles])

  const activeTskPath = useMemo(() => {
    if (selectedNode?.kind !== 'file' || !isTskJsonPath(selectedNode.path)) return null
    return selectedNode.path
  }, [selectedNode])

  const activeLinkPath = useMemo(() => {
    if (selectedNode?.kind !== 'file' || !isLinkJsonPath(selectedNode.path)) return null
    return selectedNode.path
  }, [selectedNode])

  const activeDrawioPath = useMemo(() => {
    if (selectedNode?.kind !== 'file' || !isDrawioPath(selectedNode.path)) return null
    return selectedNode.path
  }, [selectedNode])

  const activeE2Path = useMemo(() => {
    if (selectedNode?.kind !== 'file' || !isE2JsonPath(selectedNode.path)) return null
    return selectedNode.path
  }, [selectedNode])

  const activeEt2Path = useMemo(() => {
    if (selectedNode?.kind !== 'file' || !isEt2JsonPath(selectedNode.path)) return null
    return selectedNode.path
  }, [selectedNode])

  const activeRBasePath = useMemo(() => {
    if (selectedNode?.kind !== 'file' || !isRBaseIndexedPath(selectedNode.path)) return null
    return selectedNode.path
  }, [selectedNode])

  const fsmapEmbedLocId = useMemo(() => {
    if (embeddedFsmapRoot === null || !selectedNode) return null
    const norm = selectedNode.path.replace(/\\/g, '/')
    const root = embeddedFsmapRoot.replace(/\\/g, '/')
    let rel = norm
    if (root) {
      if (norm === root) return null
      if (!norm.startsWith(`${root}/`)) return null
      rel = norm.slice(root.length + 1)
    }
    const top = rel.split('/').filter(Boolean)[0]
    return top ?? null
  }, [embeddedFsmapRoot, selectedNode])

  const isLegacyTaskFile = useMemo(
    () => selectedNode?.kind === 'file' && isTaskFilePath(selectedNode.path),
    [selectedNode],
  )

  const tskFile = useTskFile(activeTskPath, fileSources)
  const linkFile = useLinkFile(activeLinkPath, fileSources)
  const drawioFile = useDrawioFile(activeDrawioPath, fileSources)
  const e2File = useE2File(activeE2Path, fileSources)
  const et2File = useEt2File(activeEt2Path, fileSources)
  const e2BoardViewPath = fileView?.viewer === 'e2-board' ? fileView.path : null
  const et2BoardViewPath = fileView?.viewer === 'et2-board' ? fileView.path : null
  const e2BoardViewFile = useE2File(e2BoardViewPath, fileSources)
  const et2BoardViewFile = useEt2File(et2BoardViewPath, fileSources)
  const rBaseViewPath = fileView?.viewer === 'r-base' ? fileView.path : null
  const rBaseViewFile = useRBaseFile(rBaseViewPath, fileSources)

  const indexedPathsList = useMemo(
    () => manifest?.entries.map((e) => e.path) ?? [],
    [manifest?.entries],
  )

  const e2PreviewSyncRef = useRef({
    activeE2Path: null as string | null,
    e2BoardViewPath: null as string | null,
    reloadDetail: (() => Promise.resolve()) as () => void | Promise<void>,
    reloadView: (() => Promise.resolve()) as () => void | Promise<void>,
  })
  e2PreviewSyncRef.current = {
    activeE2Path,
    e2BoardViewPath,
    reloadDetail: e2File.reload,
    reloadView: e2BoardViewFile.reload,
  }

  useEffect(() => {
    return subscribeE2Saved((msg) => {
      if (!fileSources) return
      const sync = e2PreviewSyncRef.current
      if (msg.path === sync.activeE2Path) void sync.reloadDetail()
      if (msg.path === sync.e2BoardViewPath) void sync.reloadView()
      void (async () => {
        try {
          const text = await readTextFromStore(fileSources, msg.path)
          const name = msg.path.split('/').pop() ?? msg.path
          registerSidecarFile({
            relativePath: msg.path,
            name,
            kind: 'file',
            size: new Blob([text]).size,
            lastModified: msg.savedAt,
          })
        } catch {
          /* Datei evtl. gelöscht */
        }
      })()
    })
  }, [fileSources, registerSidecarFile])

  useEffect(() => {
    return subscribeEt2Saved((msg) => {
      if (!fileSources || !canWrite) return
      void (async () => {
        try {
          const text = await readTextFromStore(fileSources, msg.path)
          const name = msg.path.split('/').pop() ?? msg.path
          registerSidecarFile({
            relativePath: msg.path,
            name,
            kind: 'file',
            size: new Blob([text]).size,
            lastModified: msg.savedAt,
          })
        } catch {
          /* ignore */
        }
      })()
    })
  }, [canWrite, fileSources, registerSidecarFile])

  const [linkDraft, setLinkDraft] = useState<FsidxLinkFile | null>(null)
  const [linkSaving, setLinkSaving] = useState(false)
  const [linkSaveError, setLinkSaveError] = useState<string | null>(null)
  const [linkCreateParentPath, setLinkCreateParentPath] = useState<string | null>(null)
  const [linkCreateBusy, setLinkCreateBusy] = useState(false)
  const et2TaskEditor = useEt2TaskEditor(selectedTskTaskRef, fileSources, selectionRevision)

  useEffect(() => {
    if (linkFile.doc) setLinkDraft(linkFile.doc)
    else setLinkDraft(null)
    setLinkSaveError(null)
  }, [linkFile.doc, activeLinkPath])

  useEffect(() => {
    if (!activeTskPath) {
      setSelectedTskTaskRef(null)
      return
    }
    if (!selectedTskTaskRef || !selectedTskTaskRef.startsWith(`${activeTskPath}#`)) {
      const first = tskFile.tasks[0]
      setSelectedTskTaskRef(first?.relativePath ?? null)
    }
  }, [activeTskPath, tskFile.tasks, selectedTskTaskRef])

  const fileViewTarget = useMemo(() => {
    if (!fileView) return null
    if (fileView.viewer === 'markdown' && fileView.path.includes('/.et2/tasks/')) {
      const fromList = et2Tasks.tasks.find((t) => t.relativePath === fileView.path)
      if (fromList) return { ...fileView, name: fromList.title }
      if (looksLikeOpaqueId(fileView.name)) {
        return { ...fileView, name: 'Aufgabe' }
      }
    }
    if (
      fileView.viewer === 'markdown' &&
      looksLikeOpaqueId(fileView.name) &&
      markdown.contentPath === fileView.path
    ) {
      return { ...fileView, name: markdown.content.slice(0, 40) || 'Markdown' }
    }
    if (fileView.viewer === 'link' && linkDraft && fileView.path === activeLinkPath) {
      return { ...fileView, name: linkDraft.title }
    }
    const entry = manifest?.entries.find((e) => e.id === fileView.id)
    return {
      viewer: fileView.viewer,
      path: fileView.path,
      name: fileView.name,
      lastModified: entry?.lastModified,
    }
  }, [fileView, et2Tasks.tasks, markdown.content, linkDraft, activeLinkPath, manifest?.entries])


  const inspectNode = useMemo(() => {
    if (!manifest) return null
    return selectedNode ?? currentNode ?? manifest.tree
  }, [manifest, selectedNode, currentNode])

  const indexSearchActive = isActiveIndexSearch(searchQuery)
  const previewInSidebar = viewerPinned || indexSearchActive

  const bumpFileDetailsReselect = useCallback(
    (entry: { id: string; path: string; kind: string } | null) => {
      if (!entry || entry.kind !== 'file') return
      setSelectionRevision((r) => r + 1)
      if (detailMetadataVisible) setPreferFileDetails(true)
      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
        setMobileDetailOpen(true)
      }
      if (fileView?.id === entry.id && !viewerPinned) {
        setFileView(null)
      }
      const ref = taskRefFromPath(entry.path)
      if (ref) {
        setSelectedTskTaskRef(makeBundledTaskRef(ref.bundlePath, ref.taskId))
      }
    },
    [detailMetadataVisible, fileView, viewerPinned],
  )

  const navigateToPath = useCallback(
    (path: string, selectId?: string | null, options?: { clearSearch?: boolean }) => {
      if (selectId != null && selectId === selectedId && manifest) {
        const entry = manifest.entries.find((e) => e.id === selectId) ?? null
        bumpFileDetailsReselect(entry)
      } else if (selectId !== undefined && selectId !== selectedId) {
        setPreferFileDetails(false)
      }
      setCurrentPath(sanitizeScopePath(path, showEt2DotFiles))
      if (options?.clearSearch !== false) setSearchQuery('')
      setMetadataTarget(null)
      setSaveError(null)
      setFileView(null)
      if (selectId !== undefined) setSelectedId(selectId)
    },
    [
      setCurrentPath,
      setSearchQuery,
      setSelectedId,
      showEt2DotFiles,
      selectedId,
      manifest,
      bumpFileDetailsReselect,
    ],
  )

  const handleFsmapOpenLoc = useCallback(
    (locId: string) => {
      const root = embeddedFsmapRoot ?? ''
      const trimmed = locId.trim()
      if (!trimmed) return
      const path = root ? `${root}/${trimmed}`.replace(/\/+/g, '/') : trimmed
      const entry = manifest?.entries.find((e) => e.path === path)
      navigateToPath(path, entry?.id ?? null)
    },
    [embeddedFsmapRoot, manifest, navigateToPath],
  )

  useEffect(() => {
    const next = sanitizeScopePath(currentPath, showEt2DotFiles)
    if (next !== currentPath) setCurrentPath(next)
  }, [currentPath, showEt2DotFiles, setCurrentPath])

  useEffect(() => {
    if (!manifest || currentPath === '') return
    if (!findNodeByPath(manifest.tree, currentPath)) {
      setCurrentPath('')
      setSelectedId(null)
    }
  }, [manifest, currentPath, setCurrentPath, setSelectedId])

  const jsonPreview = useMemo(() => {
    if (!manifest) return ''
    const target = inspectNode ?? manifest.tree
    const slice =
      target === manifest.tree
        ? {
            version: manifest.version,
            indexedAt: manifest.indexedAt,
            rootName: manifest.rootName,
            stats: manifest.stats,
          }
        : target
    return JSON.stringify(slice, null, 2)
  }, [manifest, inspectNode])

  useEffect(() => {
    if (
      prevSelectedIdForDetailsRef.current !== null &&
      prevSelectedIdForDetailsRef.current !== selectedId
    ) {
      setPreferFileDetails(false)
    }
    prevSelectedIdForDetailsRef.current = selectedId
  }, [selectedId])

  const isMobileLayout = viewportWidth < 1024

  useEffect(() => {
    if (!isMobileLayout) setMobileDetailOpen(false)
  }, [isMobileLayout])

  useEffect(() => {
    if (isMobileLayout && preferFileDetails) setMobileDetailOpen(true)
  }, [isMobileLayout, preferFileDetails])

  const handleOpenTaskFromAggregate = useCallback(
    (taskRef: string, bundlePath: string) => {
      if (!manifest) return
      const bundleEntry = manifest.entries.find((e) => e.path === bundlePath)
      const dirPath = bundlePath.includes('/')
        ? bundlePath.slice(0, bundlePath.lastIndexOf('/'))
        : ''
      navigateToPath(dirPath, bundleEntry?.id ?? null)
      const ref = taskRefFromPath(taskRef)
      if (ref) setSelectedTskTaskRef(makeBundledTaskRef(ref.bundlePath, ref.taskId))
      else if (isBundledTaskRef(taskRef)) setSelectedTskTaskRef(taskRef)
    },
    [manifest, navigateToPath],
  )

  const applyOpenViewer = useCallback(
    (
      viewer: FileViewerKind,
      path: string,
      name: string,
      id: string,
      size?: number,
    ) => {
      setMetadataTarget(null)
      setSelectedId(id)
      const entrySize =
        size ?? manifest?.entries.find((e) => e.id === id)?.size
      if (shouldConfirmHeavyPreview(viewer, entrySize)) {
        setHeavyPreviewConfirm({
          viewer,
          path,
          name,
          id,
          size: entrySize,
        })
        return
      }
      setHeavyPreviewConfirm(null)
      setFileView({ viewer, path, name, id, size: entrySize ?? size })
      if (!isActiveIndexSearch(searchQuery)) setSearchQuery('')
    },
    [manifest?.entries, searchQuery, setSelectedId, setSearchQuery],
  )

  const openViewer = useCallback(
    (
      viewer: FileViewerKind,
      path: string,
      name: string,
      id: string,
      size?: number,
    ) => {
      void (async () => {
        if (viewer === 'link' && fileSources) {
          const openedTab = await tryOpenLinkTabFromPath(fileSources, path)
          if (openedTab) {
            setMetadataTarget(null)
            setSelectedId(id)
            setHeavyPreviewConfirm(null)
            setFileView((prev) => (prev?.viewer === 'link' ? null : prev))
            if (!isActiveIndexSearch(searchQuery)) setSearchQuery('')
            return
          }
        }
        applyOpenViewer(viewer, path, name, id, size)
      })()
    },
    [applyOpenViewer, fileSources, searchQuery, setSelectedId, setSearchQuery],
  )

  type PreviewSyncEntry = {
    id: string
    path: string
    name: string
    kind: string
    size?: number
    extension?: string
  }

  const syncPreviewToSelection = useCallback(
    (entry: PreviewSyncEntry | null) => {
      if (metadataTarget) return
      if (entry?.kind === 'file') {
        setPreferFileDetails(false)
      }
      if (!entry || entry.kind !== 'file') {
        setFileView((prev) => {
          if (!prev || !manifest) return null
          if (prev.viewer !== 'markdown') return null
          const still = manifest.entries.some(
            (e) => e.kind === 'file' && (e.id === prev.id || e.path === prev.path),
          )
          return still ? prev : null
        })
        return
      }
      if (
        isTskJsonPath(entry.path) ||
        isTaskFilePath(entry.path) ||
        isDrawioPath(entry.path)
      ) {
        setFileView(null)
        return
      }
      let viewer: FileViewerKind
      if (isE2JsonPath(entry.path)) viewer = 'e2-board'
      else if (isEt2JsonPath(entry.path)) viewer = 'et2-board'
      else if (isRBaseIndexedPath(entry.path)) viewer = 'r-base'
      else viewer = defaultViewerForFile(entry.path, entry.extension)

      if (viewer === 'link') {
        openViewer(viewer, entry.path, entry.name, entry.id, entry.size)
        return
      }
      applyOpenViewer(viewer, entry.path, entry.name, entry.id, entry.size)
    },
    [metadataTarget, manifest, applyOpenViewer, openViewer, setPreferFileDetails],
  )

  useEffect(() => {
    if (!viewerPinned || metadataTarget) return
    syncPreviewToSelection(selectedNode)
  }, [viewerPinned, selectedNode, metadataTarget, syncPreviewToSelection])

  const handleTreeSelectPath = useCallback(
    (path: string, nodeId: string) => {
      navigateToPath(path, nodeId)
      if (!manifest) return
      const entry = manifest.entries.find((e) => e.id === nodeId)
      if (entry?.kind === 'file') syncPreviewToSelection(entry)
    },
    [manifest, navigateToPath, syncPreviewToSelection],
  )

  const handleSelectEntry = useCallback(
    (id: string, event?: React.MouseEvent, orderedIds?: string[]) => {
      const toggle = Boolean(event && (event.ctrlKey || event.metaKey))
      const shift = Boolean(event?.shiftKey)
      const isSamePrimary = !toggle && !shift && selectedId === id
      if (toggle && manifest) {
        setSelectedIds((prev) => {
          const next = new Set<string>(
            prev.size > 0 ? [...prev] : selectedId ? [selectedId] : [],
          )
          if (next.has(id)) next.delete(id)
          else next.add(id)
          setSelectedIdRaw(id)
          selectionAnchorRef.current = id
          return next
        })
        return
      }
      if (shift && selectionAnchorRef.current && orderedIds?.length) {
        applyListSelection(rangeSelectIds(orderedIds, selectionAnchorRef.current, id), id)
        return
      }
      if (!manifest) {
        setSelectedId(id)
        return
      }
      const fromSearch = searchResults.find((e) => e.id === id)
      const entry =
        fromSearch ?? manifest.entries.find((e) => e.id === id) ?? null
      if (!entry) {
        setSelectedId(id)
        return
      }
      const ref = taskRefFromPath(entry.path)
      if (ref) {
        const bundleEntry = manifest.entries.find((e) => e.path === ref.bundlePath)
        const dirPath = ref.bundlePath.includes('/')
          ? ref.bundlePath.slice(0, ref.bundlePath.lastIndexOf('/'))
          : ''
        navigateToPath(dirPath, bundleEntry?.id ?? null, {
          clearSearch: !fromSearch,
        })
        setSelectedTskTaskRef(makeBundledTaskRef(ref.bundlePath, ref.taskId))
        return
      }
      if (entry.kind === 'file' && !toggle && !shift) {
        if (!isSamePrimary) setPreferFileDetails(false)
        const previewAligned = filePreviewMatchesEntry(fileView, entry)
        if (!previewAligned) {
          syncPreviewToSelection(entry)
        } else if (isSamePrimary) {
          bumpFileDetailsReselect(entry)
        }
        if (isActiveIndexSearch(searchQuery) && typeof window !== 'undefined' && window.innerWidth < 1024) {
          setMobileDetailOpen(true)
        }
      }
      setSelectedId(id)
    },
    [
      manifest,
      searchQuery,
      searchResults,
      setSelectedId,
      setSelectedIdRaw,
      applyListSelection,
      selectedId,
      fileView,
      setSearchQuery,
      navigateToPath,
      bumpFileDetailsReselect,
      syncPreviewToSelection,
    ],
  )

  const handleSaveFolderBookmark = useCallback(async () => {
    if (fileSources?.kind !== 'handles' || !supportsFsPicker) return
    await addFolderBookmark(fileSources.root)
  }, [addFolderBookmark, fileSources, supportsFsPicker])

  const currentFolderBookmark = useMemo(() => {
    const name = manifest?.rootName
    if (!name) return undefined
    return folderBookmarks.find((b) => b.folderName === name)
  }, [folderBookmarks, manifest?.rootName])

  const currentWorkspaceBookmarked = Boolean(currentFolderBookmark)

  const handleToggleWorkspaceBookmark = useCallback(() => {
    if (currentFolderBookmark) {
      void removeFolderBookmarkById(currentFolderBookmark.id)
    } else {
      void handleSaveFolderBookmark()
    }
  }, [currentFolderBookmark, removeFolderBookmarkById, handleSaveFolderBookmark])

  const canToggleWorkspaceBookmark =
    supportsFsPicker && fileSources?.kind === 'handles'

  const handleOpenFolderBookmark = useCallback(
    async (bookmark: FolderBookmark) => {
      const handle = await resolveFolderBookmarkHandle(bookmark)
      if (!handle) return
      await indexFromDirectoryHandle(handle)
    },
    [indexFromDirectoryHandle, resolveFolderBookmarkHandle],
  )

  const handleBookmarkActivate = useCallback(
    (bookmark: WorkspaceBookmark) => {
      if (!manifest) return
      if (bookmark.kind === 'file') {
        const parent = bookmark.path.includes('/')
          ? bookmark.path.slice(0, bookmark.path.lastIndexOf('/'))
          : ''
        const entry = manifest.entries.find((e) => e.path === bookmark.path)
        navigateToPath(parent, entry?.id ?? null)
        if (entry) handleSelectEntry(entry.id)
        return
      }
      navigateToPath(bookmark.path, null)
    },
    [manifest, navigateToPath, handleSelectEntry],
  )

  const markdownEditorProps = useMemo(
    () =>
      fileView?.viewer === 'markdown'
        ? {
            content: markdown.content,
            contentPath: markdown.contentPath,
            updateContent: markdown.updateContent,
            viewMode: markdown.viewMode,
            setViewMode: markdown.setViewMode,
            loading: markdown.loading,
            error: markdown.error,
            canWrite,
            saving: markdown.saving,
            saveError: markdown.saveError,
            selectionRevision,
          }
        : null,
    [fileView?.viewer, markdown, canWrite, selectionRevision],
  )

  const htmlEditorProps = useMemo(
    () =>
      fileView?.viewer === 'html'
        ? {
            content: htmlDoc.content,
            updateContent: htmlDoc.updateContent,
            viewMode: htmlDoc.viewMode,
            setViewMode: htmlDoc.setViewMode,
            loading: htmlDoc.loading,
            error: htmlDoc.error,
            canWrite,
            saving: htmlDoc.saving,
            saveError: htmlDoc.saveError,
            selectionRevision,
          }
        : null,
    [fileView?.viewer, htmlDoc, canWrite, selectionRevision],
  )

  const csvEditorProps = useMemo(
    () =>
      fileView?.viewer === 'csv'
        ? {
            content: csvDoc.content,
            updateContent: csvDoc.updateContent,
            rows: csvDoc.rows,
            updateCell: csvDoc.updateCell,
            appendRow: csvDoc.appendRow,
            appendColumn: csvDoc.appendColumn,
            deleteRows: csvDoc.deleteRows,
            deleteColumns: csvDoc.deleteColumns,
            format: csvDoc.format,
            updateFormat: csvDoc.updateFormat,
            viewMode: csvDoc.viewMode,
            setViewMode: csvDoc.setViewMode,
            loading: csvDoc.loading,
            error: csvDoc.error,
            canWrite,
            saving: csvDoc.saving,
            saveError: csvDoc.saveError,
            dirty: csvDoc.dirty,
            save: csvDoc.save,
          }
        : null,
    [fileView?.viewer, csvDoc, canWrite],
  )

  const handleDirectoryReadme = useCallback(
    async (dirPath: string, dirId: string) => {
      if (!manifest) return
      const dirNode = findNodeByPath(manifest.tree, dirPath)
      if (!dirNode || dirNode.kind !== 'directory') return

      const mdPath = directoryReadmePath(dirPath)
      const existing = manifest.entries.find((e) => e.path === mdPath)
      let entryId = existing?.id ?? dirId

      if (!existing) {
        if (!fileSources || !canWrite) {
          window.alert(
            'README.md anlegen: Ordner mit Chrome/Edge öffnen (Schreibzugriff). Alternativ nur per Download.',
          )
          return
        }
        const body = buildDefaultDirectoryReadme(dirNode, manifest.rootName)
        await writeTextToStore(fileSources, mdPath, body)
        const lastModified = Date.now()
        const size = new Blob([body]).size
        const id = registerSidecarFile({
          relativePath: mdPath,
          name: DIRECTORY_README_NAME,
          kind: 'file',
          size,
          lastModified,
        })
        entryId = id ?? entryId
        clearMarkdownDrafts(); clearHtmlDrafts(); clearCsvDrafts()
      }

      setMetadataTarget(null)
      openViewer('markdown', mdPath, DIRECTORY_README_NAME, entryId, existing?.size)
    },
    [manifest, fileSources, canWrite, registerSidecarFile, openViewer],
  )

  const openMetadata = useCallback((path: string, name: string, id: string) => {
    setFileView(null)
    setMetadataTarget({ path, name, id })
    setSelectedId(id)
    setSearchQuery('')
    setSaveError(null)
  }, [setSelectedId, setSearchQuery])

  const onFallbackChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files
      if (!files?.length) return
      const first = files[0] as File & { webkitRelativePath?: string }
      const rootName = first.webkitRelativePath?.split('/')[0] ?? 'Selected folder'
      clearMarkdownDrafts(); clearHtmlDrafts(); clearCsvDrafts()
      clearSidecarDrafts()
      setFileView(null)
      setMetadataTarget(null)
      indexFromFileList(files, rootName)
      e.target.value = ''
    },
    [indexFromFileList],
  )

  const onImportJson = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      if (!file) return
      const reader = new FileReader()
      reader.onload = () => {
        try {
          clearMarkdownDrafts(); clearHtmlDrafts(); clearCsvDrafts()
          clearSidecarDrafts()
          setFileView(null)
          setMetadataTarget(null)
          loadManifestJson(JSON.parse(String(reader.result)))
        } catch (err) {
          alert(err instanceof Error ? err.message : 'Invalid JSON file')
        }
      }
      reader.readAsText(file)
      e.target.value = ''
    },
    [loadManifestJson],
  )

  const handleClear = useCallback(() => {
    clearMarkdownDrafts(); clearHtmlDrafts(); clearCsvDrafts()
    clearSidecarDrafts()
    setFileView(null)
    setMetadataTarget(null)
    lockAllVaults()
    setVaultUnlockTarget(null)
    clearIndex()
  }, [clearIndex])

  const handleOpenFolder = useCallback(async () => {
    clearMarkdownDrafts(); clearHtmlDrafts(); clearCsvDrafts()
    clearSidecarDrafts()
    setFileView(null)
    setMetadataTarget(null)
    await indexFromPicker()
  }, [indexFromPicker])

  const handleNewFolder = useCallback(
    async (parentPath: string) => {
      if (!fileSources || !canWrite) {
        window.alert('Ordner anlegen: Chrome/Edge mit Schreibzugriff.')
        return
      }
      const name = window.prompt('Name des neuen Ordners:', 'Neuer Ordner')
      if (name === null || !name.trim()) return
      try {
        const { relativePath, row } = await createDirectoryInScope(fileSources, parentPath, name)
        registerSidecarFile(row)
        navigateToPath(relativePath, null)
      } catch (err) {
        window.alert(err instanceof Error ? err.message : 'Ordner konnte nicht angelegt werden')
      }
    },
    [fileSources, canWrite, registerSidecarFile, navigateToPath],
  )

  useEffect(() => {
    if (!vaultUnlockTarget || !fileSources) {
      setVaultUnlockPasswordHint(null)
      return
    }
    let cancelled = false
    void (async () => {
      try {
        const text = await readTextFromStore(
          fileSources,
          vaultMarkerPathForRoot(vaultUnlockTarget),
        )
        const marker = parseVaultMarker(text)
        if (!cancelled) {
          setVaultUnlockPasswordHint(marker?.passwordHint?.trim() || null)
        }
      } catch {
        if (!cancelled) setVaultUnlockPasswordHint(null)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [vaultUnlockTarget, fileSources])

  const handleVaultCreateSubmit = useCallback(
    async (parentPath: string, values: VaultCreateFormValues) => {
      if (!fileSources || !canWrite) {
        throw new Error('Tresor anlegen: Chrome/Edge mit Schreibzugriff.')
      }
      if (!manifest) {
        throw new Error('Index nicht geladen.')
      }
      const { rows, vaultRoot } = await createVaultFolderInScope(
        fileSources,
        parentPath,
        values.name,
        { passwordHint: values.passwordHint || undefined },
      )
      for (const row of rows) registerSidecarFile(row)
      setFileSources((prev) => {
        if (!prev) return prev
        const roots = new Set(prev.vaultRoots ?? [])
        roots.add(vaultRoot)
        return { ...prev, vaultRoots: [...roots] }
      })
      navigateToPath(vaultRoot, null)
      const key = await deriveVaultKeyFromPassword(values.password)
      const { manifest: next, skippedEntries } = await unlockVaultAndMergeIndex(
        fileSources,
        manifest,
        vaultRoot,
        key,
      )
      replaceManifest(next)
      setVaultUiTick((t) => t + 1)
      if (skippedEntries > 0) {
        window.alert(
          `${skippedEntries} verschlüsselte Datei/Ordner auf der Platte konnten mit diesem Schlüssel nicht gelesen werden (Rest des Tresors wurde entsperrt).`,
        )
      }
    },
    [
      fileSources,
      canWrite,
      manifest,
      registerSidecarFile,
      navigateToPath,
      setFileSources,
      replaceManifest,
    ],
  )

  const handleNewVaultFolder = useCallback(
    (parentPath: string) => {
      if (!fileSources || !canWrite) {
        window.alert('Tresor anlegen: Chrome/Edge mit Schreibzugriff.')
        return
      }
      setVaultCreateParentPath(parentPath)
    },
    [fileSources, canWrite],
  )

  const handleVaultUnlock = useCallback(
    async (key: CryptoKey) => {
      if (!fileSources || !manifest || !vaultUnlockTarget) return
      const { manifest: next, skippedEntries } = await unlockVaultAndMergeIndex(
        fileSources,
        manifest,
        vaultUnlockTarget,
        key,
      )
      replaceManifest(next)
      setVaultUiTick((t) => t + 1)
      if (skippedEntries > 0) {
        window.alert(
          `${skippedEntries} verschlüsselte Datei/Ordner auf der Platte konnten mit diesem Schlüssel nicht gelesen werden (Rest des Tresors wurde entsperrt).`,
        )
      }
    },
    [fileSources, manifest, vaultUnlockTarget, replaceManifest],
  )

  const handleVaultLock = useCallback(
    (vaultRoot: string) => {
      if (!manifest) return
      const next = closeVaultInSession(fileSources, manifest, vaultRoot)
      replaceManifest(next)
      setVaultUiTick((t) => t + 1)
      if (selectedId && !next.entries.some((e) => e.id === selectedId)) {
        setSelectedId(null)
      }
    },
    [fileSources, manifest, replaceManifest, selectedId, setSelectedId],
  )

  const handleSaveLinkFile = useCallback(async () => {
    if (!activeLinkPath || !fileSources || !linkDraft || !canWrite) return
    setLinkSaving(true)
    setLinkSaveError(null)
    try {
      const { row } = await writeLinkFileToStore(fileSources, activeLinkPath, linkDraft)
      registerSidecarFile(row)
      await linkFile.reload()
      if (fileView?.path === activeLinkPath) {
        setFileView((prev) =>
          prev ? { ...prev, name: linkDraft.title, size: row.size } : prev,
        )
      }
    } catch (err) {
      setLinkSaveError(err instanceof Error ? err.message : 'Speichern fehlgeschlagen')
    } finally {
      setLinkSaving(false)
    }
  }, [
    activeLinkPath,
    fileSources,
    linkDraft,
    canWrite,
    registerSidecarFile,
    linkFile,
    fileView?.path,
  ])

  const sidebarMaxWidthEffective = useMemo(() => {
    if (typeof window === 'undefined') return sidebarMaxWidth
    return maxSidebarWidthForGrid({
      sidebarMinWidth,
      maxAllowed: maxWidthForDrawio(),
      viewportWidth,
      treeWidthPx,
      treeCollapsed,
    })
  }, [
    maxWidthForDrawio,
    sidebarMaxWidth,
    sidebarMinWidth,
    treeCollapsed,
    treeWidthPx,
    viewportWidth,
  ])

  const handleSidebarResizeLive = useCallback(
    (width: number) => {
      setSidebarWidthPx(width, sidebarMaxWidthEffective, { persist: false })
    },
    [setSidebarWidthPx, sidebarMaxWidthEffective],
  )

  const handleSidebarResizeCommit = useCallback(
    (width: number) => {
      setSidebarWidthPx(width, sidebarMaxWidthEffective)
    },
    [setSidebarWidthPx, sidebarMaxWidthEffective],
  )

  const syncMainGridSidebarLayout = useCallback(() => {
    if (typeof window === 'undefined' || sidebarCollapsed) return
    const target = clampSidebarWidthForGrid({
      sidebarWidthPx,
      sidebarMinWidth,
      maxAllowed: maxWidthForDrawio(),
      viewportWidth: window.innerWidth,
      treeWidthPx,
      treeCollapsed,
    })
    if (target !== sidebarWidthPx) {
      setSidebarWidthPx(target, sidebarMaxWidthEffective)
    }
  }, [
    maxWidthForDrawio,
    setSidebarWidthPx,
    sidebarCollapsed,
    sidebarMaxWidthEffective,
    sidebarMinWidth,
    sidebarWidthPx,
    treeCollapsed,
    treeWidthPx,
  ])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const onLayout = () => {
      setViewportWidth(window.innerWidth)
      syncMainGridSidebarLayout()
    }
    window.addEventListener('resize', onLayout)
    document.addEventListener('visibilitychange', onLayout)
    onLayout()
    return () => {
      window.removeEventListener('resize', onLayout)
      document.removeEventListener('visibilitychange', onLayout)
    }
  }, [syncMainGridSidebarLayout])

  const handleTreeResizeLive = useCallback(
    (width: number) => {
      setTreeWidthPx(width, { persist: false })
    },
    [setTreeWidthPx],
  )

  const handleTreeResizeCommit = useCallback(
    (width: number) => {
      setTreeWidthPx(width)
    },
    [setTreeWidthPx],
  )

  const handleWidenDrawioPanel = useCallback(() => {
    const target = Math.min(
      maxWidthForDrawio(),
      Math.max(sidebarWidthPx, Math.floor(window.innerWidth * 0.72)),
    )
    setSidebarWidthPx(target, maxWidthForDrawio())
  }, [maxWidthForDrawio, setSidebarWidthPx, sidebarWidthPx])

  useEffect(() => {
    if (!activeDrawioPath) setDrawioDetailFullscreen(false)
  }, [activeDrawioPath])

  useEffect(() => {
    if (!activeE2Path) setE2DetailFullscreen(false)
  }, [activeE2Path])

  useEffect(() => {
    if (!activeEt2Path) setEt2DetailFullscreen(false)
  }, [activeEt2Path])

  useEffect(() => {
    if (!drawioDetailFullscreen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawioDetailFullscreen(false)
    }
    window.addEventListener('keydown', onKey)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
    }
  }, [drawioDetailFullscreen])

  useEffect(() => {
    if (!e2DetailFullscreen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setE2DetailFullscreen(false)
    }
    window.addEventListener('keydown', onKey)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
    }
  }, [e2DetailFullscreen])

  useEffect(() => {
    if (!et2DetailFullscreen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setEt2DetailFullscreen(false)
    }
    window.addEventListener('keydown', onKey)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
    }
  }, [et2DetailFullscreen])

  const persistDrawioXml = useCallback(
    async (xml: string, drawioPath: string) => {
      if (!fileSources || !canWrite) return
      const name = drawioPath.split('/').pop() ?? drawioPath
      await writeTextToStore(fileSources, drawioPath, xml)
      registerSidecarFile({
        relativePath: drawioPath,
        name,
        kind: 'file',
        size: new Blob([xml]).size,
        lastModified: Date.now(),
      })
    },
    [fileSources, canWrite, registerSidecarFile],
  )

  const handleDrawioXmlChange = useCallback(
    (xml: string) => {
      if (!activeDrawioPath || !canWrite) return
      drawioFile.setXml(xml)
      setDrawioSaveError(null)
      if (drawioSaveTimerRef.current) clearTimeout(drawioSaveTimerRef.current)
      drawioSaveTimerRef.current = setTimeout(() => {
        void (async () => {
          setDrawioSaving(true)
          try {
            await persistDrawioXml(xml, activeDrawioPath)
          } catch (err) {
            setDrawioSaveError(err instanceof Error ? err.message : 'Speichern fehlgeschlagen')
          } finally {
            setDrawioSaving(false)
          }
        })()
      }, 700)
    },
    [activeDrawioPath, canWrite, drawioFile, persistDrawioXml],
  )

  const e2BoardViewerProps = useMemo(
    () =>
      e2BoardViewPath
        ? {
            json: e2BoardViewFile.json,
            loading: e2BoardViewFile.loading,
            error: e2BoardViewFile.error,
            canWrite,
          }
        : null,
    [
      e2BoardViewPath,
      e2BoardViewFile.json,
      e2BoardViewFile.loading,
      e2BoardViewFile.error,
      canWrite,
    ],
  )

  const et2BoardViewerProps = useMemo(
    () =>
      et2BoardViewPath
        ? {
            json: et2BoardViewFile.json,
            loading: et2BoardViewFile.loading,
            error: et2BoardViewFile.error,
            canWrite,
          }
        : null,
    [
      et2BoardViewPath,
      et2BoardViewFile.json,
      et2BoardViewFile.loading,
      et2BoardViewFile.error,
      canWrite,
    ],
  )

  const rBaseViewerProps = useMemo(
    () =>
      rBaseViewPath
        ? {
            kind: rBaseViewFile.kind,
            dataset: rBaseViewFile.dataset,
            project: rBaseViewFile.project,
            loading: rBaseViewFile.loading,
            error: rBaseViewFile.error,
            workspaceRoot: null,
          }
        : null,
    [
      rBaseViewPath,
      rBaseViewFile.kind,
      rBaseViewFile.dataset,
      rBaseViewFile.project,
      rBaseViewFile.loading,
      rBaseViewFile.error,
    ],
  )

  const rBaseActiveFile = useRBaseFile(activeRBasePath, fileSources)

  const handleNewDrawioFile = useCallback(
    async (parentPath: string) => {
      if (!fileSources || !canWrite) {
        window.alert('Diagramm anlegen: Chrome/Edge mit Schreibzugriff.')
        return
      }
      const nameInput = window.prompt('Name (ohne Endung):', CREATE_FILENAME_STEM.drawio)
      if (nameInput === null) return
      try {
        const { row } = await createDrawioInScope(
          fileSources,
          parentPath,
          nameInput.trim() || undefined,
          indexedPathList,
        )
        const newId = registerSidecarFile(row)
        navigateToPath(parentPath, null)
        const widen = Math.min(
          maxWidthForDrawio(),
          Math.max(sidebarWidthPx, 720, Math.floor(window.innerWidth * 0.55)),
        )
        setSidebarWidthPx(widen, maxWidthForDrawio())
        if (newId) handleSelectEntry(newId)
      } catch (err) {
        window.alert(err instanceof Error ? err.message : 'Diagramm konnte nicht angelegt werden')
      }
    },
    [
      fileSources,
      canWrite,
      indexedPathList,
      registerSidecarFile,
      navigateToPath,
      handleSelectEntry,
      maxWidthForDrawio,
      setSidebarWidthPx,
      sidebarWidthPx,
    ],
  )

  const handleNewFsmap = useCallback(
    async (parentPath: string) => {
      if (!fileSources || !canWrite || !manifest) {
        window.alert('Lageplan anlegen: Chrome/Edge mit Schreibzugriff.')
        return
      }
      const norm = parentPath.replace(/\\/g, '/').replace(/^\/+/, '').replace(/\/+$/, '')
      const sidecarPath = sidecarPathInScope(norm)
      if (manifest.entries.some((e) => e.path === sidecarPath)) {
        window.alert(`In diesem Scope existiert bereits „${sidecarPath}“.`)
        return
      }
      const title = window.prompt('Titel des Lageplans:', norm ? norm.split('/').pop() : 'Lageplan')
      if (title === null || !title.trim()) return
      const useSimple = window.confirm(
        '„Simple“-Koordinaten (Pixel-Karte ohne GPS)?\n\nOK = Simple (ohne Web-Basemap)\nAbbrechen = EPSG3857 (Geokoordinaten + Basemap)',
      )
      const crs = useSimple ? 'Simple' : 'EPSG3857'
      const basemap: FsmapBasemapChoice = crs === 'EPSG3857' ? 'osm' : 'none'
      const localTiles = window.confirm(
        'Lokale XYZ-Kacheln als Extra unter _map/tiles/ vorbereiten?\n\nOK = tiles/-Ordner anlegen (offline-Detailkarte)\nAbbrechen = nur Basemap / leerer Hintergrund',
      )
      const basemapLine =
        crs === 'Simple' ? 'Hintergrund: ohne Basemap (Simple)' : `Basemap: ${basemap}`
      const tilesLine = localTiles ? '• _map/tiles/ (Extra-Kacheln)\n' : ''
      if (
        !window.confirm(
          `GeoPackage-Lageplan in „${norm || 'Workspace-Stamm'}“ anlegen?\n\n${basemapLine}\n\nEs werden angelegt:\n• lageplan.gpkg\n• lageplan.fsmap.json\n${tilesLine}\nIm Scope auf diesen Ordner öffnet sich fsmap.`,
        )
      ) {
        return
      }
      try {
        const { rows, projectDir } = await createFsmapWorkspaceAtScope(fileSources, norm, {
          title: title.trim(),
          crs,
          basemap,
          localTiles,
        })
        for (const row of rows) registerSidecarFile(row)
        navigateToPath(projectDir, null)
      } catch (err) {
        window.alert(err instanceof Error ? err.message : 'Lageplan konnte nicht angelegt werden.')
      }
    },
    [fileSources, canWrite, manifest, registerSidecarFile, navigateToPath],
  )

  const handleNewRBase = useCallback(
    async (parentPath: string) => {
      if (!fileSources || !canWrite || !manifest) {
        window.alert('R-Base anlegen: Chrome/Edge mit Schreibzugriff.')
        return
      }
      const norm = parentPath.replace(/\\/g, '/').replace(/^\/+/, '').replace(/\/+$/, '')
      const roots = fileSources.rbaseRoots ?? []
      const workspaceRoot = scopeRBaseRoot(norm, roots)
      const projectPath = projectConfigPathForScope(norm)
      const projectInIndex = manifest.entries.some((e) => e.path === projectPath)

      try {
        if (!projectInIndex && (workspaceRoot === null || workspaceRoot === norm)) {
          if (
            !window.confirm(
              `In diesem Ordner einen R-Base-Workspace anlegen?\n\nEs wird „r-base.project.json“ geschrieben. Im Scope auf diesen Ordner siehst du die eingebettete R-Base-Oberfläche.`,
            )
          ) {
            return
          }
          const withDataset = window.confirm('Gleich einen leeren Datensatz-Ordner mit meta.json anlegen?')
          let datasetFolderName: string | undefined
          let locId: string | undefined
          let bezeichnung: string | undefined
          if (withDataset) {
            const suggested = suggestNextLocId(
              manifest.entries.map((e) => e.path),
              norm,
            )
            const folder = window.prompt('Ordnername für den Datensatz:', suggested)
            if (folder === null) return
            datasetFolderName = folder.trim() || suggested
            const locInput = window.prompt('locId (R-Base):', suggested)
            if (locInput === null) return
            locId = locInput.trim() || suggested
            const bez = window.prompt('Bezeichnung:', datasetFolderName)
            if (bez === null) return
            bezeichnung = bez.trim() || datasetFolderName
          }
          const { rows, rbaseRoot } = await createRBaseWorkspaceAtScope(fileSources, norm, {
            datasetFolderName,
            locId,
            bezeichnung,
          })
          for (const row of rows) registerSidecarFile(row)
          setFileSources((prev) => {
            if (!prev) return prev
            return {
              ...prev,
              rbaseRoots: mergeRBaseRootLists(prev.rbaseRoots, [rbaseRoot]),
            }
          })
          navigateToPath(norm, null)
          return
        }

        if (workspaceRoot !== null) {
          const suggested = suggestNextLocId(
            manifest.entries.map((e) => e.path),
            workspaceRoot,
          )
          const folder = window.prompt('Neuer Datensatz — Ordnername:', suggested)
          if (folder === null || !folder.trim()) return
          const locInput = window.prompt('locId:', suggested)
          if (locInput === null) return
          const locId = locInput.trim() || suggested
          const bez = window.prompt('Bezeichnung:', folder.trim())
          if (bez === null) return
          const { rows, datasetDir } = await createRBaseDatasetInScope(
            fileSources,
            norm,
            folder.trim(),
            locId,
            bez.trim() || folder.trim(),
          )
          for (const row of rows) registerSidecarFile(row)
          navigateToPath(datasetDir, null)
          return
        }

        window.alert(
          'Kein R-Base hier: In den gewünschten Ordner wechseln (Scope) und dort „R-Base anlegen“ — oder innerhalb eines bestehenden R-Base-Workspaces einen Datensatz anlegen.',
        )
      } catch (err) {
        window.alert(err instanceof Error ? err.message : 'R-Base konnte nicht angelegt werden.')
      }
    },
    [
      fileSources,
      canWrite,
      manifest,
      registerSidecarFile,
      setFileSources,
      navigateToPath,
    ],
  )

  const handleNewE2Board = useCallback(
    async (parentPath: string) => {
      if (!fileSources || !canWrite) {
        window.alert('E2-Board anlegen: Chrome/Edge mit Schreibzugriff.')
        return
      }
      const nameInput = window.prompt('Name (ohne Endung):', CREATE_FILENAME_STEM.e2)
      if (nameInput === null) return
      try {
        const { row } = await createE2BoardInScope(
          fileSources,
          parentPath,
          nameInput.trim() || undefined,
          indexedPathList,
        )
        const newId = registerSidecarFile(row)
        navigateToPath(parentPath, null)
        const widen = Math.min(
          maxWidthForDrawio(),
          Math.max(sidebarWidthPx, 720, Math.floor(window.innerWidth * 0.55)),
        )
        setSidebarWidthPx(widen, maxWidthForDrawio())
        if (newId) {
          handleSelectEntry(newId)
          openViewer('e2-board', row.relativePath, row.name, newId, row.size)
          openE2EditorTab(row.relativePath)
        }
      } catch (err) {
        window.alert(err instanceof Error ? err.message : 'E2-Board konnte nicht angelegt werden')
      }
    },
    [
      fileSources,
      canWrite,
      indexedPathList,
      registerSidecarFile,
      navigateToPath,
      handleSelectEntry,
      maxWidthForDrawio,
      setSidebarWidthPx,
      sidebarWidthPx,
      openViewer,
    ],
  )

  const runPluginCreate = useCallback(
    async (pluginId: string, parentPath: string) => {
      const create = getCreatePlugins().find((p) => p.id === pluginId)
      if (!create) return
      if (!fileSources || !canWrite) {
        window.alert(`${create.label}: Chrome/Edge mit Schreibzugriff.`)
        return
      }
      try {
        await create.run({
          parentPath,
          fileSources,
          indexedPaths: indexedPathList,
          promptStem: (defaultStem) => window.prompt('Name (ohne Endung):', defaultStem),
          registerRow: registerSidecarFile,
          navigateToParent: (p) => navigateToPath(p, null),
          openCreated: (row, newId, viewerKind) => {
            if (!newId) return
            handleSelectEntry(newId)
            openViewer(viewerKind, row.relativePath, row.name, newId, row.size)
          },
        })
      } catch (err) {
        window.alert(err instanceof Error ? err.message : 'Anlegen fehlgeschlagen')
      }
    },
    [
      fileSources,
      canWrite,
      indexedPathList,
      registerSidecarFile,
      navigateToPath,
      handleSelectEntry,
      openViewer,
    ],
  )

  const pluginCreateActions = useMemo(
    () =>
      getCreatePlugins().map((p) => ({
        id: p.id,
        title: p.title,
        ariaLabel: p.label,
        icon: p.icon,
        onClick: () => void runPluginCreate(p.id, currentPath),
      })),
    [runPluginCreate, currentPath],
  )

  const handleNewEt2Board = useCallback(
    async (parentPath: string) => {
      if (!fileSources || !canWrite) {
        window.alert('ET2-Board anlegen: Chrome/Edge mit Schreibzugriff.')
        return
      }
      const nameInput = window.prompt('Name (ohne Endung):', CREATE_FILENAME_STEM.e2)
      if (nameInput === null) return
      try {
        const { row } = await createEt2BoardInScope(
          fileSources,
          parentPath,
          nameInput.trim() || undefined,
          indexedPathList,
        )
        const newId = registerSidecarFile(row)
        navigateToPath(parentPath, null)
        const widen = Math.min(
          maxWidthForDrawio(),
          Math.max(sidebarWidthPx, 720, Math.floor(window.innerWidth * 0.55)),
        )
        setSidebarWidthPx(widen, maxWidthForDrawio())
        if (newId) {
          handleSelectEntry(newId)
          openViewer('et2-board', row.relativePath, row.name, newId, row.size)
          openEt2EditorTab(row.relativePath)
        }
      } catch (err) {
        window.alert(err instanceof Error ? err.message : 'ET2-Board konnte nicht angelegt werden')
      }
    },
    [
      fileSources,
      canWrite,
      indexedPathList,
      registerSidecarFile,
      navigateToPath,
      handleSelectEntry,
      maxWidthForDrawio,
      setSidebarWidthPx,
      sidebarWidthPx,
      openViewer,
    ],
  )

  const handleNewLinkFile = useCallback(
    (parentPath: string) => {
      if (!fileSources || !canWrite) {
        window.alert('Link anlegen: Chrome/Edge mit Schreibzugriff.')
        return
      }
      setLinkCreateParentPath(parentPath)
    },
    [fileSources, canWrite],
  )

  const handleConfirmNewLink = useCallback(
    async (result: LinkCreateResult) => {
      if (!fileSources || !canWrite || linkCreateParentPath === null) return
      setLinkCreateBusy(true)
      const parentPath = linkCreateParentPath
      try {
        const { linkPath, row } = await createNewLinkFile(fileSources, parentPath, {
          url: result.url,
          title: result.title,
          note: result.note,
          openIn: result.openIn,
          indexedPaths: indexedPathList,
        })
        const openedTab = await tryOpenLinkTabFromPath(fileSources, linkPath)
        const newId = registerSidecarFile(row)
        navigateToPath(parentPath, null)
        setLinkCreateParentPath(null)
        if (newId) {
          handleSelectEntry(newId)
          if (!openedTab) {
            openViewer('link', linkPath, row.name, newId, row.size)
          }
        }
      } catch (err) {
        window.alert(err instanceof Error ? err.message : 'Link konnte nicht angelegt werden')
      } finally {
        setLinkCreateBusy(false)
      }
    },
    [
      fileSources,
      canWrite,
      linkCreateParentPath,
      indexedPathList,
      registerSidecarFile,
      navigateToPath,
      handleSelectEntry,
      openViewer,
    ],
  )

  const handleUploadFilesToScope = useCallback(
    async (scopePath: string, files: File[]) => {
      if (!fileSources || !canWrite) {
        window.alert('Dateien ablegen: Chrome/Edge mit Schreibzugriff auf den Workspace-Ordner.')
        return
      }
      try {
        const rows = await uploadFilesToScope(fileSources, scopePath, files)
        for (const row of rows) registerSidecarFile(row)
        if (rows.some((r) => isTskJsonPath(r.relativePath))) et2Tasks.reload()
      } catch (err) {
        window.alert(err instanceof Error ? err.message : 'Dateien konnten nicht abgelegt werden')
      }
    },
    [fileSources, canWrite, registerSidecarFile, et2Tasks],
  )

  const handlePasteFromClipboard = useCallback(
    async (parentPath: string) => {
      if (!fileSources || !canWrite) {
        window.alert('Einfügen: Chrome/Edge mit Schreibzugriff auf den Workspace-Ordner.')
        return
      }
      if (!manifest) return
      const existingNames = new Set(
        manifest.entries
          .filter((e) => e.kind === 'file' && e.parentPath === parentPath)
          .map((e) => e.name),
      )
      try {
        const file = await readClipboardAsFile(existingNames)
        if (!file) {
          window.alert('Zwischenablage: kein Text oder Bild gefunden.')
          return
        }
        const rows = await uploadFilesToScope(fileSources, parentPath, [file])
        const row = rows[0]
        if (!row) return
        const id = registerSidecarFile(row)
        if (id) {
          const kind = defaultViewerForFile(row.relativePath, row.name.split('.').pop())
          openViewer(kind, row.relativePath, row.name, id, row.size)
        }
      } catch (err) {
        window.alert(err instanceof Error ? err.message : 'Einfügen aus Zwischenablage fehlgeschlagen')
      }
    },
    [fileSources, canWrite, manifest, registerSidecarFile, openViewer],
  )

  const handleNewMarkdown = useCallback(
    async (parentPath: string) => {
      if (!fileSources || !canWrite) {
        window.alert('Datei anlegen: Chrome/Edge mit Schreibzugriff.')
        return
      }
      const name = window.prompt('Name (ohne Endung):', CREATE_FILENAME_STEM.markdown)
      if (name === null || !name.trim()) return
      try {
        const { relativePath, row } = await createMarkdownInScope(fileSources, parentPath, name)
        const id = registerSidecarFile(row)
        clearMarkdownDrafts(); clearHtmlDrafts(); clearCsvDrafts()
        if (id) {
          openViewer('markdown', relativePath, row.name, id, row.size)
        }
      } catch (err) {
        window.alert(err instanceof Error ? err.message : 'Markdown konnte nicht angelegt werden')
      }
    },
    [fileSources, canWrite, registerSidecarFile, openViewer],
  )

  const handleNewCsvFile = useCallback(
    async (parentPath: string) => {
      if (!fileSources || !canWrite) {
        window.alert('Datei anlegen: Chrome/Edge mit Schreibzugriff.')
        return
      }
      const name = window.prompt('Name (ohne Endung):', CREATE_FILENAME_STEM.csv)
      if (name === null || !name.trim()) return
      try {
        const { relativePath, row } = await createCsvInScope(fileSources, parentPath, name)
        const id = registerSidecarFile(row)
        clearMarkdownDrafts(); clearHtmlDrafts(); clearCsvDrafts()
        if (id) {
          openViewer('csv', relativePath, row.name, id, row.size)
        }
      } catch (err) {
        window.alert(err instanceof Error ? err.message : 'CSV konnte nicht angelegt werden')
      }
    },
    [fileSources, canWrite, registerSidecarFile, openViewer],
  )

  const pickNextTaskRefAfterDelete = useCallback(
    (removedIds: string[]) => {
      const remaining = tskFile.tasks.filter((t) => !removedIds.includes(t.taskId))
      if (remaining.length === 0) {
        setSelectedTskTaskRef(null)
        return
      }
      const current = selectedTskTaskRef ? taskRefFromPath(selectedTskTaskRef) : null
      if (current && removedIds.includes(current.taskId)) {
        const deleted = tskFile.tasks.find((t) => t.taskId === current.taskId)
        const sibling = remaining.find(
          (t) => (t.parentId ?? null) === (deleted?.parentId ?? null) && t.taskId !== current.taskId,
        )
        const parent = deleted?.parentId
          ? remaining.find((t) => t.taskId === deleted.parentId)
          : null
        setSelectedTskTaskRef((sibling ?? parent ?? remaining[0]).relativePath)
      }
    },
    [tskFile.tasks, selectedTskTaskRef],
  )

  const handleEt2SiblingAfter = useCallback(
    async (anchorTaskId: string) => {
      if (!activeTskPath || !fileSources || !canWrite) {
        window.alert('Neue Aufgabe: .tsk.json mit Schreibzugriff öffnen.')
        return
      }
      const parentDir = activeTskPath.includes('/')
        ? activeTskPath.slice(0, activeTskPath.lastIndexOf('/'))
        : ''
      try {
        const result = await createEt2TaskOnDisk(fileSources, {
          dirPath: parentDir,
          tskPath: activeTskPath,
          title: '',
          body: '',
          insertAfterTaskId: anchorTaskId,
          indexedPaths: indexedPathList,
        })
        registerSidecarFile(result.row)
        clearMarkdownDrafts(); clearHtmlDrafts(); clearCsvDrafts()
        et2Tasks.reload()
        await tskFile.reload()
        setSelectedTskTaskRef(result.relativePath)
        setTitleFocusTick((t) => t + 1)
      } catch (err) {
        window.alert(err instanceof Error ? err.message : 'Aufgabe konnte nicht angelegt werden')
      }
    },
    [
      activeTskPath,
      fileSources,
      canWrite,
      registerSidecarFile,
      et2Tasks,
      indexedPathList,
      tskFile,
    ],
  )

  const handleEt2Subtask = useCallback(
    async (parentTaskId?: string) => {
      if (!activeTskPath || !fileSources || !canWrite) {
        window.alert('Unteraufgabe: .tsk.json mit Schreibzugriff öffnen.')
        return
      }
      let parentId: string | null = null
      if (parentTaskId !== undefined) {
        parentId = parentTaskId
      } else if (tskFile.tasks.length === 0) {
        parentId = null
      } else if (selectedTskTaskRef) {
        parentId = taskRefFromPath(selectedTskTaskRef)?.taskId ?? null
      }
      if (tskFile.tasks.length > 0 && parentId === null) {
        window.alert(
          'Unteraufgabe: zuerst übergeordnete Aufgabe wählen, oder „+ Aufgabe“ für gleiche Ebene.',
        )
        return
      }
      const parentDir = activeTskPath.includes('/')
        ? activeTskPath.slice(0, activeTskPath.lastIndexOf('/'))
        : ''
      try {
        const result = await createEt2TaskOnDisk(fileSources, {
          dirPath: parentDir,
          tskPath: activeTskPath,
          title: '',
          body: '',
          parentId,
          indexedPaths: indexedPathList,
        })
        registerSidecarFile(result.row)
        clearMarkdownDrafts(); clearHtmlDrafts(); clearCsvDrafts()
        et2Tasks.reload()
        await tskFile.reload()
        setSelectedTskTaskRef(result.relativePath)
        setTitleFocusTick((t) => t + 1)
      } catch (err) {
        window.alert(err instanceof Error ? err.message : 'Unteraufgabe konnte nicht angelegt werden')
      }
    },
    [
      activeTskPath,
      selectedTskTaskRef,
      fileSources,
      canWrite,
      registerSidecarFile,
      et2Tasks,
      indexedPathList,
      tskFile,
    ],
  )

  const handleEt2DeleteTask = useCallback(
    async (taskId: string) => {
      if (!activeTskPath || !fileSources || !canWrite) return
      try {
        const { row, removedIds } = await deleteEt2TaskFromBundle(fileSources, activeTskPath, taskId)
        registerSidecarFile({
          relativePath: activeTskPath,
          name: activeTskPath.split('/').pop() ?? activeTskPath,
          kind: 'file',
          size: row.size,
          lastModified: row.lastModified ?? Date.now(),
        })
        pickNextTaskRefAfterDelete(removedIds)
        et2Tasks.reload()
        await tskFile.reload()
      } catch (err) {
        window.alert(err instanceof Error ? err.message : 'Löschen fehlgeschlagen')
      }
    },
    [
      activeTskPath,
      fileSources,
      canWrite,
      registerSidecarFile,
      pickNextTaskRefAfterDelete,
      et2Tasks,
      tskFile,
    ],
  )

  const handleEt2ReparentConfirm = useCallback(
    async (newParentId: string | null) => {
      if (!activeTskPath || !fileSources || !canWrite || !reparentTaskId) return
      try {
        const { row } = await reparentEt2Task(fileSources, activeTskPath, reparentTaskId, newParentId)
        registerSidecarFile({
          relativePath: activeTskPath,
          name: activeTskPath.split('/').pop() ?? activeTskPath,
          kind: 'file',
          size: row.size,
          lastModified: row.lastModified ?? Date.now(),
        })
        setReparentTaskId(null)
        et2Tasks.reload()
        await tskFile.reload()
      } catch (err) {
        window.alert(err instanceof Error ? err.message : 'Verschieben fehlgeschlagen')
      }
    },
    [activeTskPath, fileSources, canWrite, reparentTaskId, registerSidecarFile, et2Tasks, tskFile],
  )

  const finalizeNewEt2Task = useCallback(
    async (dirPath: string, title: string, body: string) => {
      if (!fileSources) {
        throw new Error('Ordner nicht verbunden. Bitte oben „Ordner verbinden“.')
      }
      const effectiveTitle = title.trim() || DEFAULT_NEW_TASK_TITLE
      const { row, bundlePath, taskId } = await createEt2TaskOnDisk(fileSources, {
        dirPath,
        title: effectiveTitle,
        body,
        indexedPaths: indexedPathList,
      })
      const entryId = registerSidecarFile(row)
      clearMarkdownDrafts(); clearHtmlDrafts(); clearCsvDrafts()
      et2Tasks.reload()
      if (entryId) setSelectedId(entryId)
      setSelectedTskTaskRef(makeBundledTaskRef(bundlePath, taskId))
    },
    [fileSources, registerSidecarFile, et2Tasks, indexedPathList, setSelectedId],
  )

  const openNewEt2TaskWithDialog = useCallback(
    (dirPath: string) => {
      if (!fileSources || !canWrite) return
      setNewEt2TaskRequest({ dirPath })
    },
    [fileSources, canWrite],
  )

  const handleConnectWorkspace = useCallback(() => {
    if (supportsFsPicker) {
      if (needsFolderReconnect) void reconnectLastFolder()
      else void handleOpenFolder()
    } else {
      fallbackInputRef.current?.click()
    }
  }, [supportsFsPicker, needsFolderReconnect, reconnectLastFolder, handleOpenFolder])

  const handleSaveEt2TaskContent = useCallback(async () => {
    if (!selectedTskTaskRef) return
    try {
      const stats = await et2TaskEditor.save()
      if (!stats) return
      const ref = taskRefFromPath(selectedTskTaskRef)
      const rel = ref?.bundlePath ?? activeTskPath
      if (!rel) return
      const name = rel.split('/').pop() ?? rel
      registerSidecarFile({
        relativePath: rel,
        name,
        kind: 'file',
        size: stats.size,
        lastModified: stats.lastModified,
      })
      if (ref?.taskId) {
        tskFile.patchTask(ref.taskId, stats.persisted)
        et2Tasks.patchTask(selectedTskTaskRef, stats.persisted)
      }
    } catch {
      // Fehler im Hook gesetzt
    }
  }, [
    selectedTskTaskRef,
    et2TaskEditor,
    registerSidecarFile,
    activeTskPath,
    tskFile,
    et2Tasks,
  ])

  useEt2Autosave({
    enabled: Boolean(activeTskPath && selectedTskTaskRef),
    dirty: et2TaskEditor.dirty,
    loading: et2TaskEditor.loading,
    save: handleSaveEt2TaskContent,
    debounceMs: 400,
    watch: [
      et2TaskEditor.title,
      et2TaskEditor.body,
      et2TaskEditor.status,
      et2TaskEditor.tags,
      et2TaskEditor.dueDate,
      et2TaskEditor.reminderDate,
      et2TaskEditor.link,
      et2TaskEditor.command,
      et2TaskEditor.effort,
      et2TaskEditor.effortUnit,
    ],
  })

  const reloadTskBundleOnDisk = useCallback(
    async (bundlePath: string, row: { size?: number; lastModified?: number }) => {
      registerSidecarFile({
        relativePath: bundlePath,
        name: bundlePath.split('/').pop() ?? bundlePath,
        kind: 'file',
        size: row.size,
        lastModified: row.lastModified ?? Date.now(),
      })
      void et2Tasks.reload({ silent: true })
      await tskFile.reload({ silent: true })
    },
    [registerSidecarFile, et2Tasks, tskFile],
  )

  const handleEt2NestTask = useCallback(
    async (taskId: string, newParentId: string | null) => {
      if (!activeTskPath || !fileSources || !canWrite) return
      try {
        const { row } = await nestEt2TaskUnder(fileSources, activeTskPath, taskId, newParentId)
        await reloadTskBundleOnDisk(activeTskPath, row)
      } catch (err) {
        window.alert(err instanceof Error ? err.message : 'Verschieben fehlgeschlagen')
      }
    },
    [activeTskPath, fileSources, canWrite, reloadTskBundleOnDisk],
  )

  const handleEt2ReorderTask = useCallback(
    async (taskId: string, anchorTaskId: string, place: 'before' | 'after') => {
      if (!activeTskPath || !fileSources || !canWrite) return
      try {
        const { row } = await reorderEt2TaskRelative(
          fileSources,
          activeTskPath,
          taskId,
          anchorTaskId,
          place,
        )
        await reloadTskBundleOnDisk(activeTskPath, row)
      } catch (err) {
        window.alert(err instanceof Error ? err.message : 'Umsortieren fehlgeschlagen')
      }
    },
    [activeTskPath, fileSources, canWrite, reloadTskBundleOnDisk],
  )

  const handleEt2MoveSibling = useCallback(
    async (taskId: string, direction: 'up' | 'down') => {
      if (!activeTskPath || !fileSources || !canWrite) return
      try {
        const { row } = await moveEt2TaskSibling(fileSources, activeTskPath, taskId, direction)
        await reloadTskBundleOnDisk(activeTskPath, row)
      } catch (err) {
        window.alert(err instanceof Error ? err.message : 'Verschieben fehlgeschlagen')
      }
    },
    [activeTskPath, fileSources, canWrite, reloadTskBundleOnDisk],
  )

  const handleEt2Indent = useCallback(
    async (taskId: string) => {
      if (!activeTskPath || !fileSources || !canWrite) return
      try {
        const { row } = await indentEt2Task(fileSources, activeTskPath, taskId)
        await reloadTskBundleOnDisk(activeTskPath, row)
      } catch (err) {
        window.alert(err instanceof Error ? err.message : 'Einrücken fehlgeschlagen')
      }
    },
    [activeTskPath, fileSources, canWrite, reloadTskBundleOnDisk],
  )

  const handleEt2Outdent = useCallback(
    async (taskId: string) => {
      if (!activeTskPath || !fileSources || !canWrite) return
      try {
        const { row } = await outdentEt2Task(fileSources, activeTskPath, taskId)
        await reloadTskBundleOnDisk(activeTskPath, row)
      } catch (err) {
        window.alert(err instanceof Error ? err.message : 'Ausrücken fehlgeschlagen')
      }
    },
    [activeTskPath, fileSources, canWrite, reloadTskBundleOnDisk],
  )

  const handleOpenContextInScope = useCallback(() => {
    if (!contextMenu) return
    if (contextMenu.kind === 'directory') {
      navigateToPath(contextMenu.path, contextMenu.id)
      return
    }
    const parent = contextMenu.path.includes('/')
      ? contextMenu.path.slice(0, contextMenu.path.lastIndexOf('/'))
      : ''
    setCurrentPath(parent)
    setSelectedId(contextMenu.id)
    setFileView(null)
    setMetadataTarget(null)
    if (isTskJsonPath(contextMenu.path)) {
      setSelectedTskTaskRef(null)
    }
  }, [contextMenu, navigateToPath, setCurrentPath, setSelectedId])

  const applyRelocatedFileInIndex = useCallback(
    (from: string, row: RawFileRow, sidecarRow: RawFileRow | null, oldEntryId?: string) => {
      const newId = moveIndexedFile(from, row, sidecarRow)
      if (!newId) throw new Error('Index konnte nicht aktualisiert werden.')
      if (oldEntryId && selectedIds.has(oldEntryId)) {
        setSelectedIds((prev) => {
          if (!oldEntryId || !prev.has(oldEntryId)) return prev
          const next = new Set(prev)
          next.delete(oldEntryId)
          next.add(newId)
          return next
        })
      }
      if (selectedId === oldEntryId) setSelectedIdRaw(newId)
      if (fileView?.path === from) {
        setFileView((prev) =>
          prev ? { ...prev, path: row.relativePath, name: row.name, id: newId } : prev,
        )
      }
      if (metadataTarget?.path === from) {
        setMetadataTarget({
          ...metadataTarget,
          path: row.relativePath,
          name: row.name,
        })
      }
      if (selectedTskTaskRef) {
        const ref = taskRefFromPath(selectedTskTaskRef)
        if (ref?.bundlePath === from) {
          setSelectedTskTaskRef(makeBundledTaskRef(row.relativePath, ref.taskId))
        }
      }
      void et2Tasks.reload()
      if (aggregateTasksDir !== null) void aggregateEt2Tasks.reload()
      return newId
    },
    [
      moveIndexedFile,
      selectedId,
      selectedIds,
      setSelectedIdRaw,
      fileView?.path,
      metadataTarget,
      selectedTskTaskRef,
      et2Tasks,
      aggregateTasksDir,
      aggregateEt2Tasks,
      setSelectedId,
    ],
  )

  const applyDirectorySubtreeRelocate = useCallback(
    (from: string, newPath: string, rows: RawFileRow[], oldEntry?: { id: string }) => {
      const selPath = selectedNode?.path ?? null
      const { newRootId, selectionId } = moveIndexedDirectory(from, newPath, rows, selPath)
      if (fileSources?.kind === 'handles' && fileSources.vaultRoots?.length) {
        const roots = fileSources.vaultRoots.map((r) => {
          if (r === from) return newPath
          if (r.startsWith(`${from}/`)) return remapSubtreePath(from, newPath, r)
          return r
        })
        setFileSources((prev) => (prev ? { ...prev, vaultRoots: roots } : prev))
      }
      if (selectionId) setSelectedId(selectionId)
      else if (oldEntry && selectedId === oldEntry.id && newRootId) setSelectedId(newRootId)
      if (pathIsUnderDir(from, currentPath)) {
        setCurrentPath(remapSubtreePath(from, newPath, currentPath))
      }
      if (fileView && pathIsUnderDir(from, fileView.path)) {
        const np = remapSubtreePath(from, newPath, fileView.path)
        setFileView((prev) =>
          prev
            ? {
                ...prev,
                path: np,
                name: np.split('/').pop() ?? prev.name,
                id: selectionId && prev.path === selPath ? selectionId : prev.id,
              }
            : prev,
        )
      }
      if (metadataTarget && pathIsUnderDir(from, metadataTarget.path)) {
        const np = remapSubtreePath(from, newPath, metadataTarget.path)
        setMetadataTarget({
          ...metadataTarget,
          path: np,
          name: np.split('/').pop() ?? metadataTarget.name,
        })
      }
      if (selectedTskTaskRef) {
        const ref = taskRefFromPath(selectedTskTaskRef)
        if (ref && pathIsUnderDir(from, ref.bundlePath)) {
          setSelectedTskTaskRef(
            makeBundledTaskRef(remapSubtreePath(from, newPath, ref.bundlePath), ref.taskId),
          )
        }
      }
      if (aggregateTasksDir !== null && pathIsUnderDir(from, aggregateTasksDir)) {
        setAggregateTasksDir(remapSubtreePath(from, newPath, aggregateTasksDir))
      }
      void et2Tasks.reload()
      if (aggregateTasksDir !== null) void aggregateEt2Tasks.reload()
    },
    [
      moveIndexedDirectory,
      fileSources,
      setFileSources,
      selectedNode?.path,
      selectedId,
      setSelectedId,
      currentPath,
      setCurrentPath,
      fileView,
      metadataTarget,
      selectedTskTaskRef,
      aggregateTasksDir,
      setAggregateTasksDir,
      et2Tasks,
      aggregateEt2Tasks,
    ],
  )

  const handleMoveEntryToDirectory = useCallback(
    async (sourcePath: string, destDirPath: string, kind: 'file' | 'directory') => {
      if (!fileSources || !canWrite || !manifest) return
      const from = sourcePath.replace(/\\/g, '/')
      const destDir = destDirPath.replace(/\\/g, '/')
      if (kind === 'directory') {
        if (!from) return
        const oldEntry = manifest.entries.find((e) => e.path === from && e.kind === 'directory')
        try {
          const { newPath, rows } = await moveDirectoryInStore(
            fileSources,
            from,
            destDir,
            manifest,
          )
          applyDirectorySubtreeRelocate(from, newPath, rows, oldEntry)
        } catch (err) {
          window.alert(err instanceof Error ? err.message : 'Ordner konnte nicht verschoben werden')
        }
        return
      }

      const newPath = resolveMoveFilePath(from, destDir)
      if (newPath === from) return
      const oldEntry = manifest.entries.find((e) => e.path === from)
      try {
        const { row, sidecarRow } = await moveFileInStore(
          fileSources,
          from,
          destDir,
          indexedFilePaths,
        )
        applyRelocatedFileInIndex(from, row, sidecarRow, oldEntry?.id)
      } catch (err) {
        window.alert(err instanceof Error ? err.message : 'Verschieben fehlgeschlagen')
      }
    },
    [
      fileSources,
      canWrite,
      manifest,
      indexedFilePaths,
      applyRelocatedFileInIndex,
      applyDirectorySubtreeRelocate,
    ],
  )

  const handleRenameDirectory = useCallback(
    async (dirPath: string, currentName: string) => {
      if (!fileSources || !canWrite || !manifest) return
      const from = dirPath.replace(/\\/g, '/')
      if (!from) return
      const input = window.prompt('Ordner umbenennen:', currentName)
      if (input === null) return
      let newName: string
      try {
        newName = normalizeRenameDirectoryNameInput(input)
      } catch (err) {
        window.alert(err instanceof Error ? err.message : 'Ungültiger Ordnername')
        return
      }
      const oldEntry = manifest.entries.find((e) => e.path === from && e.kind === 'directory')
      try {
        const { newPath, rows } = await renameDirectoryInStore(
          fileSources,
          from,
          newName,
          manifest,
        )
        applyDirectorySubtreeRelocate(from, newPath, rows, oldEntry)
      } catch (err) {
        window.alert(err instanceof Error ? err.message : 'Umbenennen fehlgeschlagen')
      }
    },
    [fileSources, canWrite, manifest, applyDirectorySubtreeRelocate],
  )

  const handleRenameFile = useCallback(
    async (filePath: string, currentName: string) => {
      if (!fileSources || !canWrite || !manifest) return
      const from = filePath.replace(/\\/g, '/')
      if (isSidecarForIndexedFile(from, indexedFilePaths)) {
        window.alert(
          'Metadaten-JSON (.json): Bitte die zugehörige Datei umbenennen — die Metadaten werden mit verschoben.',
        )
        return
      }
      const promptTitle = isTskJsonPath(from)
        ? 'Aufgaben-Datei umbenennen (ohne Endung):'
        : 'Datei umbenennen (ohne Endung):'
      const input = window.prompt(promptTitle, fileStemForPrompt(currentName, from))
      if (input === null) return
      let newName: string
      try {
        newName = resolveRenamedFileName(from, currentName, input)
      } catch (err) {
        window.alert(err instanceof Error ? err.message : 'Ungültiger Dateiname')
        return
      }
      const oldEntry = manifest.entries.find((e) => e.path === from)
      try {
        const { row, sidecarRow } = await renameFileInStore(
          fileSources,
          from,
          newName,
          indexedFilePaths,
        )
        applyRelocatedFileInIndex(from, row, sidecarRow, oldEntry?.id)
      } catch (err) {
        window.alert(err instanceof Error ? err.message : 'Umbenennen fehlgeschlagen')
      }
    },
    [fileSources, canWrite, manifest, indexedFilePaths, applyRelocatedFileInIndex],
  )

  const handleDeleteContextTarget = useCallback(async () => {
    if (!contextMenu || !fileSources || !manifest) return
    const { path, kind, name } = contextMenu
    if (kind === 'directory' && path === '') return
    const label = kind === 'directory' ? `Ordner „${name}“` : `Datei „${name}“`
    const detail =
      kind === 'directory'
        ? 'Inklusive aller Dateien und Unterordner auf der Festplatte.'
        : 'Die Datei wird von der Festplatte entfernt.'
    if (!window.confirm(`${label} endgültig löschen?\n\n${detail}`)) return
    try {
      await deletePathFromStore(fileSources, path, kind)
      if (!removeIndexedPath(path, kind)) {
        throw new Error('Eintrag fehlt im Index.')
      }
      if (selectedId === contextMenu.id) {
        setSelectedId(null)
        setSelectedTskTaskRef(null)
      }
      if (kind === 'directory' && (currentPath === path || currentPath.startsWith(`${path}/`))) {
        const parent = path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : ''
        setCurrentPath(parent)
      }
      const victim = fileView?.path
      if (
        victim &&
        (victim === path || (kind === 'directory' && victim.startsWith(`${path}/`)))
      ) {
        setFileView(null)
      }
      if (
        metadataTarget &&
        (metadataTarget.path === path ||
          (kind === 'directory' && metadataTarget.path.startsWith(`${path}/`)))
      ) {
        setMetadataTarget(null)
      }
      et2Tasks.reload()
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Löschen fehlgeschlagen')
    }
  }, [
    contextMenu,
    fileSources,
    manifest,
    removeIndexedPath,
    selectedId,
    currentPath,
    fileView?.path,
    metadataTarget,
    et2Tasks,
    setCurrentPath,
    setSelectedId,
  ])

  const handleEt2MigrateFile = useCallback(
    async (relativePath: string, content: string, size: number) => {
      if (!fileSources) throw new Error('Keine Dateiquelle')
      await writeTextToStore(fileSources, relativePath, content)
      const name = relativePath.split('/').pop() ?? relativePath
      registerSidecarFile({
        relativePath,
        name,
        kind: 'file',
        size,
        lastModified: Date.now(),
      })
    },
    [fileSources, registerSidecarFile],
  )

  const handleSaveMetadata = useCallback(async () => {
    setSaveError(null)
    try {
      const stats = await sidecar.save()
      if (stats && manifest) {
        const sidecarPath = sidecarPathForFile(metadataTarget!.path)
        const name = sidecarPath.split('/').pop() ?? sidecarPath
        registerSidecarFile({
          relativePath: sidecarPath,
          name,
          kind: 'file',
          size: stats.size,
          lastModified: stats.lastModified,
        })
      }
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Speichern fehlgeschlagen')
      throw err
    }
  }, [sidecar, manifest, metadataTarget, registerSidecarFile])

  const indexing = progress.phase === 'reading'
  const indexStatusBarVisible =
    Boolean(manifest) ||
    !sessionReady ||
    progress.phase === 'reading' ||
    progress.phase === 'building' ||
    progress.phase === 'indexing' ||
    progress.phase === 'error'
  const indexStatusBarStackPx = indexStatusBarVisible ? 52 : 0

  const mobileDetailBarLabel =
    selectedNode?.name ?? (inspectNode && inspectNode !== manifest?.tree ? inspectNode.name : '')

  const centerPane = !manifest ? null : metadataTarget ? (
    <MetadataEditor
      targetPath={metadataTarget.path}
      targetName={metadataTarget.name}
      sidecarPath={sidecarPathForFile(metadataTarget.path)}
      data={sidecar.data}
      onChange={sidecar.updateData}
      viewMode={sidecar.viewMode}
      onViewModeChange={sidecar.setViewMode}
      loading={sidecar.loading}
      error={sidecar.error}
      dirty={sidecar.dirty}
      isNew={sidecar.isNew}
      canWrite={canWrite}
      onSave={handleSaveMetadata}
      onDownload={sidecar.download}
      onClose={() => setMetadataTarget(null)}
      saveError={saveError}
    />
  ) : embeddedFsmapRoot &&
    fileSources?.kind === 'handles' &&
    !metadataTarget &&
    (!fileView || viewerPinned) ? (
    <FsmapEmbed
      workspaceRoot={embeddedFsmapRoot}
      gpkgFileName={fsmapGpkgFileName}
      fileSources={fileSources}
      locId={fsmapEmbedLocId}
      onHostMutated={handleFsmapHostMutated}
      onOpenLoc={handleFsmapOpenLoc}
      onShowFolderView={(root) => handleSetFsmapEmbedEnabled(root, false)}
      className="h-full min-h-[60vh]"
    />
  ) : embeddedRBaseRoot &&
    fileSources?.kind === 'handles' &&
    !metadataTarget &&
    (!fileView || viewerPinned) ? (
    <RBaseEmbed
      workspaceRoot={embeddedRBaseRoot}
      fileSources={fileSources}
      onHostMutated={handleRBaseHostMutated}
      onShowFolderView={(root) => handleSetRBaseEmbedEnabled(root, false)}
      className="h-full min-h-[60vh]"
    />
  ) : gitDiffView ? (
    <GitDiffViewer
      fileName={gitDiffView.name}
      filePath={gitDiffView.path}
      repoCwd={gitClient.workspaceAbsPath}
      onClose={() => setGitDiffView(null)}
    />
  ) : fileView && !previewInSidebar ? (
    <FileViewerRouter
      target={fileViewTarget ?? fileView}
      fileSources={fileSources}
      onClose={() => setFileView(null)}
      variant="center"
      markdown={markdownEditorProps}
      html={htmlEditorProps}
      e2Board={e2BoardViewerProps}
      et2Board={et2BoardViewerProps}
      rBase={rBaseViewerProps}
      csv={csvEditorProps}
      indexedPaths={indexedPathsList}
      size={fileView.size}
    />
  ) : (
    <FileBrowser
      rootName={manifest.rootName}
      entries={browserEntries}
      entriesByParent={manifestIndexes?.byParent}
      onNavigate={(path, selectId) => navigateToPath(path, selectId ?? null)}
      onSelectEntry={handleSelectEntry}
      selectedId={selectedId}
      selectedIds={selectedIds}
      searchQuery={searchQuery}
      searchTasksOnly={searchTasksOnly}
      searchResults={searchResults}
      indexedFilePaths={indexedFilePaths}
      hasSidecar={hasSidecar}
      onOpenViewer={openViewer}
      onFileContextMenu={setContextMenu}
      showEt2DotFiles={showEt2DotFiles}
      scopePath={currentPath}
      canWrite={canWrite}
      onNewFolder={() => void handleNewFolder(currentPath)}
      onNewMarkdown={() => void handleNewMarkdown(currentPath)}
      onNewCsvFile={() => void handleNewCsvFile(currentPath)}
      onNewVaultFolder={() => void handleNewVaultFolder(currentPath)}
      onNewTskFile={() => openNewEt2TaskWithDialog(currentPath)}
      onNewLinkFile={() => void handleNewLinkFile(currentPath)}
      onNewDrawioFile={() => void handleNewDrawioFile(currentPath)}
      onNewE2Board={() => void handleNewE2Board(currentPath)}
      onNewEt2Board={() => void handleNewEt2Board(currentPath)}
      onNewRBase={() => void handleNewRBase(currentPath)}
      onNewFsmap={() => void handleNewFsmap(currentPath)}
      pluginCreateActions={pluginCreateActions}
      onUploadFiles={(files) => void handleUploadFilesToScope(currentPath, files)}
      vaultRoots={workspaceSpecialRoots.vaultRoots}
      rbaseRoots={workspaceSpecialRoots.rbaseRoots}
      rbaseEmbedDisabledRoots={fileSources?.rbaseEmbedDisabledRoots}
      onSetRBaseEmbedEnabled={fileSources ? handleSetRBaseEmbedEnabled : undefined}
      fsmapRoots={workspaceSpecialRoots.fsmapRoots}
      fsmapEmbedDisabledRoots={fileSources?.fsmapEmbedDisabledRoots}
      onSetFsmapEmbedEnabled={fileSources ? handleSetFsmapEmbedEnabled : undefined}
      onUnlockVault={(root) => setVaultUnlockTarget(root)}
      onLockVault={handleVaultLock}
    />
  )

  return (
    <div className="fsidx-app-shell flex flex-col bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <input
        ref={fallbackInputRef}
        type="file"
        className="hidden"
        // @ts-expect-error non-standard but widely supported
        webkitdirectory=""
        directory=""
        multiple
        onChange={onFallbackChange}
      />
      <input
        ref={importInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={onImportJson}
      />

      <div className="shrink-0">
      <PwaUpdateBanner />
      <Header
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchTasksOnly={searchTasksOnly}
        onSearchTasksOnlyChange={setSearchTasksOnly}
        onOpenFolder={handleOpenFolder}
        onFallbackInput={() => fallbackInputRef.current?.click()}
        onImportJson={() => importInputRef.current?.click()}
        onClear={handleClear}
        manifest={manifest}
        supportsFsPicker={supportsFsPicker}
        indexing={indexing}
        indexProgress={progress}
        showEt2DotFiles={showEt2DotFiles}
        onShowEt2DotFilesChange={setShowEt2DotFiles}
        hasLegacyEt2={hasLegacyEt2}
        onEt2Migrate={() => setEt2MigrateOpen(true)}
        vaultRoots={fileSources?.vaultRoots}
        folderBookmarks={folderBookmarks}
        activeFolderName={manifest?.rootName ?? null}
        currentWorkspaceBookmarked={currentWorkspaceBookmarked}
        canToggleWorkspaceBookmark={canToggleWorkspaceBookmark}
        onToggleWorkspaceBookmark={handleToggleWorkspaceBookmark}
        onOpenFolderBookmark={(b) => void handleOpenFolderBookmark(b)}
        onRemoveFolderBookmark={(id) => void removeFolderBookmarkById(id)}
        pathBookmarks={bookmarks}
        scopePath={scopePathNorm}
        selectedEntryPath={selectedEntryPath}
        scopeBookmarked={scopeBookmarked}
        onToggleScopeBookmark={handleToggleScopeBookmark}
        onBookmarkActivate={handleBookmarkActivate}
        onBookmarkRemove={removeBookmark}
        gitClient={manifest ? gitClient : null}
        onRefreshScope={fileSources ? handleRefreshScope : undefined}
        refreshingScope={scopeRefreshing}
        indexWarning={onDiskWarning}
      />
      </div>

      <LinkCreateDialog
        open={linkCreateParentPath !== null}
        busy={linkCreateBusy}
        onClose={() => {
          if (!linkCreateBusy) setLinkCreateParentPath(null)
        }}
        onConfirm={handleConfirmNewLink}
      />

      <Et2MigrateDialog
        open={et2MigrateOpen && Boolean(manifest)}
        onClose={() => setEt2MigrateOpen(false)}
        canWrite={canWrite}
        onApplyFile={handleEt2MigrateFile}
        onApplied={() => et2Tasks.reload()}
      />

      <Et2ReparentDialog
        open={Boolean(reparentTaskId) && Boolean(activeTskPath)}
        taskId={reparentTaskId ?? ''}
        tasks={tskFile.tasks}
        onCancel={() => setReparentTaskId(null)}
        onConfirm={(parentId) => void handleEt2ReparentConfirm(parentId)}
      />

      {manifest && (
        <WorkspaceConnectionBanner
          state={connectionState}
          rootName={manifest.rootName}
          supportsFsPicker={supportsFsPicker}
          onConnect={handleConnectWorkspace}
        />
      )}

      {!manifest ? (
        <Welcome
          onOpenFolder={handleOpenFolder}
          onFallback={() => fallbackInputRef.current?.click()}
          supportsFsPicker={supportsFsPicker}
          loading={indexing || !sessionReady}
          error={progress.phase === 'error' ? progress.message : undefined}
          className="min-h-0 flex-1 overflow-auto"
        />
      ) : (
        <div
          className={[
            'fsidx-main-grid relative min-h-0 flex-1',
            treeCollapsed ? 'fsidx-main-grid--tree-hidden' : '',
            sidebarCollapsed ? 'fsidx-main-grid--sidebar-hidden' : '',
            isMobileLayout
              ? indexStatusBarVisible
                ? 'pb-[calc(4.5rem+3.25rem)]'
                : 'pb-[4.5rem]'
              : '',
          ]
            .filter(Boolean)
            .join(' ')}
          style={{
            ['--fsidx-sidebar-w' as string]: `${sidebarWidthPx}px`,
            ['--fsidx-tree-w' as string]: `${treeWidthPx}px`,
          }}
        >
          {treeCollapsed && (
            <SidePanelToggle
              side="left"
              mode="expand"
              onClick={toggleTreeCollapsed}
              title="Ordnerbaum einblenden"
            />
          )}
          {sidebarCollapsed && (
            <SidePanelToggle
              side="right"
              mode="expand"
              onClick={toggleSidebarCollapsed}
              title="Detailbereich einblenden"
            />
          )}
          {!treeCollapsed && (
            <div className="relative hidden min-h-0 min-w-0 overflow-hidden lg:flex">
              <SidePanelToggle
                side="left"
                mode="collapse"
                onClick={toggleTreeCollapsed}
                title="Ordnerbaum ausblenden"
              />
              <div className="fsidx-pane min-h-0 flex-1">
                <TreeNav
              root={manifest.tree}
              entries={manifest.entries}
              entriesByParent={manifestIndexes?.byParent}
              rootName={manifest.rootName}
              currentPath={currentPath}
              selectedId={selectedId}
              showEt2DotFiles={showEt2DotFiles}
              onSelectPath={handleTreeSelectPath}
              et2TaskCountByDir={et2TaskCountByDir}
              onContextMenu={setContextMenu}
              canWrite={canWrite}
              onDropFileToDir={(path, dir, kind) => void handleMoveEntryToDirectory(path, dir, kind)}
              vaultRoots={fileSources?.vaultRoots}
              onEnsureDirLoaded={ensureDirLoaded}
                />
              </div>
              <TreeResizeHandle
                minWidth={minTreeWidth}
                maxWidth={maxTreeWidth}
                getCurrentWidth={() => treeWidthPx}
                onResize={handleTreeResizeLive}
                onResizeCommit={handleTreeResizeCommit}
              />
            </div>
          )}
          <div className="fsidx-pane min-h-0">{centerPane}</div>
          {((!sidebarCollapsed && !isMobileLayout) || (isMobileLayout && mobileDetailOpen)) && (
          <div
            className={
              isMobileLayout
                ? 'fixed inset-0 z-50 flex min-h-0 flex-col bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100'
                : 'relative hidden min-h-0 min-w-0 overflow-hidden lg:flex'
            }
          >
            {isMobileLayout ? (
              <header className="flex shrink-0 items-center gap-2 border-b border-zinc-200 px-3 py-2 dark:border-zinc-700">
                <button
                  type="button"
                  onClick={() => setMobileDetailOpen(false)}
                  className="rounded-md px-2 py-1 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  Zurück
                </button>
                <span className="min-w-0 truncate text-sm font-medium">{mobileDetailBarLabel || 'Details'}</span>
              </header>
            ) : (
              <SidePanelToggle
                side="right"
                mode="collapse"
                onClick={toggleSidebarCollapsed}
                title="Detailbereich ausblenden"
              />
            )}
            <div className="fsidx-pane min-h-0 min-w-0 flex-1">
          <DetailPanel
            manifest={manifest}
            node={inspectNode}
            jsonPreview={jsonPreview}
            aggregateTaskSlot={
              aggregateTasksDir !== null ? (
                <Et2AggregateTaskPanel
                  scopePath={aggregateTasksDir}
                  rootName={manifest.rootName}
                  tasks={aggregateEt2Tasks.tasks}
                  loading={aggregateEt2Tasks.loading}
                  onOpenTask={handleOpenTaskFromAggregate}
                  onClose={() => setAggregateTasksDir(null)}
                />
              ) : undefined
            }
            legacyNoticeSlot={
              isLegacyTaskFile && selectedNode ? (
                <LegacyTaskNotice
                  fileName={selectedNode.name}
                  canWrite={canWrite}
                  onCreateTsk={() =>
                    openNewEt2TaskWithDialog(taskContainerDir(selectedNode.path) || currentPath)
                  }
                  onOpenAsMarkdown={() =>
                    openViewer(
                      'markdown',
                      selectedNode.path,
                      selectedNode.name,
                      selectedNode.id,
                      selectedNode.size,
                    )
                  }
                />
              ) : undefined
            }
            tskDetailSlot={
              activeTskPath && selectedNode ? (
                <TskDetailPanel
                  tskPath={activeTskPath}
                  fileName={selectedNode.name}
                  tasks={tskFile.tasks}
                  loading={tskFile.loading}
                  loadError={tskFile.error}
                  selectedTaskRef={selectedTskTaskRef}
                  onSelectTask={setSelectedTskTaskRef}
                  onNewSubtask={(parentId) => void handleEt2Subtask(parentId)}
                  onNewSibling={(anchorId) => void handleEt2SiblingAfter(anchorId)}
                  onRenameTskFile={() => void handleRenameFile(activeTskPath, selectedNode.name)}
                  onDeleteTask={(taskId) => void handleEt2DeleteTask(taskId)}
                  onReparentTask={(taskId) => setReparentTaskId(taskId)}
                  onNestTask={(taskId, parentId) => void handleEt2NestTask(taskId, parentId)}
                  onReorderTask={(taskId, anchor, place) =>
                    void handleEt2ReorderTask(taskId, anchor, place)
                  }
                  onMoveSibling={(taskId, dir) => void handleEt2MoveSibling(taskId, dir)}
                  onIndentTask={(taskId) => void handleEt2Indent(taskId)}
                  onOutdentTask={(taskId) => void handleEt2Outdent(taskId)}
                  canWrite={canWrite}
                  title={et2TaskEditor.title}
                  body={et2TaskEditor.body}
                  status={et2TaskEditor.status}
                  tags={et2TaskEditor.tags}
                  dueDate={et2TaskEditor.dueDate}
                  reminderDate={et2TaskEditor.reminderDate}
                  link={et2TaskEditor.link}
                  command={et2TaskEditor.command}
                  effort={et2TaskEditor.effort}
                  effortUnit={et2TaskEditor.effortUnit}
                  onTitleChange={et2TaskEditor.updateTitle}
                  onBodyChange={et2TaskEditor.updateBody}
                  onStatusChange={et2TaskEditor.updateStatus}
                  onTagsChange={et2TaskEditor.updateTags}
                  onDueDateChange={et2TaskEditor.updateDueDate}
                  onReminderDateChange={et2TaskEditor.updateReminderDate}
                  onLinkChange={et2TaskEditor.updateLink}
                  onCommandChange={et2TaskEditor.updateCommand}
                  onEffortChange={et2TaskEditor.updateEffort}
                  onEffortUnitChange={et2TaskEditor.updateEffortUnit}
                  onDeleteFromDetail={() => {
                    const ref = selectedTskTaskRef ? taskRefFromPath(selectedTskTaskRef) : null
                    if (ref) void handleEt2DeleteTask(ref.taskId)
                  }}
                  editorLoading={et2TaskEditor.loading}
                  editorSaving={et2TaskEditor.saving}
                  editorDirty={et2TaskEditor.dirty}
                  editorError={et2TaskEditor.error}
                  editorTaskId={et2TaskEditor.taskId}
                  titleFocusTick={titleFocusTick}
                  fileSources={fileSources}
                  selectionRevision={selectionRevision}
                />
              ) : undefined
            }
            drawioDetailSlot={
              activeDrawioPath &&
              selectedNode &&
              !activeTskPath &&
              !activeLinkPath &&
              !activeE2Path &&
              !activeEt2Path &&
              !activeRBasePath ? (
                <DrawioDetailPanel
                  filePath={activeDrawioPath}
                  fileName={selectedNode.name}
                  xml={drawioFile.xml}
                  loading={drawioFile.loading}
                  loadError={drawioFile.error}
                  canWrite={canWrite}
                  saving={drawioSaving}
                  saveError={drawioSaveError}
                  fullscreen={drawioDetailFullscreen}
                  onToggleFullscreen={() => setDrawioDetailFullscreen((v) => !v)}
                  onXmlChange={handleDrawioXmlChange}
                  onWidenPanel={handleWidenDrawioPanel}
                />
              ) : undefined
            }
            drawioFullscreen={drawioDetailFullscreen}
            rBaseDetailSlot={
              !viewerPinned &&
              activeRBasePath &&
              selectedNode &&
              !activeTskPath &&
              !activeLinkPath &&
              !activeDrawioPath &&
              !activeE2Path &&
              !activeEt2Path ? (
                <RBaseDetailPanel
                  filePath={activeRBasePath}
                  fileName={selectedNode.name}
                  indexedPaths={indexedPathsList}
                  rBase={{
                    kind: rBaseActiveFile.kind,
                    dataset: rBaseActiveFile.dataset,
                    project: rBaseActiveFile.project,
                    loading: rBaseActiveFile.loading,
                    error: rBaseActiveFile.error,
                    workspaceRoot: null,
                  }}
                />
              ) : undefined
            }
            e2DetailSlot={
              !viewerPinned &&
              activeE2Path &&
              selectedNode &&
              !activeTskPath &&
              !activeLinkPath &&
              !activeDrawioPath &&
              !activeEt2Path &&
              !activeRBasePath ? (
                <E2DetailPanel
                  filePath={activeE2Path}
                  fileName={selectedNode.name}
                  json={e2File.json}
                  loading={e2File.loading}
                  loadError={e2File.error}
                  canWrite={canWrite}
                  fullscreen={e2DetailFullscreen}
                  onToggleFullscreen={() => setE2DetailFullscreen((v) => !v)}
                  onWidenPanel={handleWidenDrawioPanel}
                />
              ) : undefined
            }
            e2Fullscreen={e2DetailFullscreen}
            et2DetailSlot={
              !viewerPinned &&
              activeEt2Path &&
              selectedNode &&
              !activeTskPath &&
              !activeLinkPath &&
              !activeDrawioPath &&
              !activeE2Path &&
              !activeRBasePath ? (
                <Et2DetailPanel
                  filePath={activeEt2Path}
                  fileName={selectedNode.name}
                  json={et2File.json}
                  loading={et2File.loading}
                  loadError={et2File.error}
                  canWrite={canWrite}
                  fullscreen={et2DetailFullscreen}
                  onToggleFullscreen={() => setEt2DetailFullscreen((v) => !v)}
                  onWidenPanel={handleWidenDrawioPanel}
                />
              ) : undefined
            }
            et2Fullscreen={et2DetailFullscreen}
            linkDetailSlot={
              activeLinkPath && selectedNode && !activeTskPath ? (
                <LinkDetailPanel
                  linkPath={activeLinkPath}
                  fileName={selectedNode.name}
                  doc={linkDraft}
                  loading={linkFile.loading}
                  loadError={linkFile.error}
                  canWrite={canWrite}
                  saving={linkSaving}
                  saveError={linkSaveError}
                  onChange={(patch) =>
                    setLinkDraft((prev) => (prev ? { ...prev, ...patch } : prev))
                  }
                  onSave={() => void handleSaveLinkFile()}
                  onOpenPreview={() =>
                    openViewer(
                      'link',
                      activeLinkPath,
                      linkDraft?.title ?? selectedNode.name,
                      selectedNode.id,
                      selectedNode.size,
                    )
                  }
                />
              ) : undefined
            }
            viewerPinned={viewerPinned}
            onViewerPinnedChange={setViewerPinned}
            viewerSlot={
              previewInSidebar && fileView ? (
                <FileViewerRouter
                  target={fileViewTarget ?? fileView}
                  fileSources={fileSources}
                  onClose={() => setFileView(null)}
                  variant="sidebar"
                  markdown={markdownEditorProps}
                  html={htmlEditorProps}
                  e2Board={e2BoardViewerProps}
                  et2Board={et2BoardViewerProps}
                  rBase={rBaseViewerProps}
                  csv={csvEditorProps}
                  indexedPaths={indexedPathsList}
                  size={fileView.size}
                />
              ) : undefined
            }
            onDirectoryReadme={(dirPath, dirId) => void handleDirectoryReadme(dirPath, dirId)}
            hasDirectoryReadme={
              inspectNode?.kind === 'directory'
                ? indexedFilePaths.has(directoryReadmePath(inspectNode.path))
                : false
            }
            onSidebarWidthChange={handleSidebarResizeLive}
            onSidebarWidthCommit={handleSidebarResizeCommit}
            sidebarWidthPx={sidebarWidthPx}
            sidebarMinWidth={sidebarMinWidth}
            sidebarMaxWidth={sidebarMaxWidthEffective}
            metadataVisible={detailMetadataVisible}
            onMetadataVisibleChange={setDetailMetadataVisible}
            suppressPinnedViewer={preferFileDetails}
          />
            </div>
          </div>
          )}
          {isMobileLayout && manifest && !mobileDetailOpen && (
            <MobileDetailBar
              label={mobileDetailBarLabel}
              onOpen={() => setMobileDetailOpen(true)}
              stackAbovePx={indexStatusBarStackPx}
            />
          )}
        </div>
      )}

      <IndexStatusBar
        progress={progress}
        indexMode={indexMode}
        sourceKind={sourceKind}
        manifest={manifest}
        onDiskWarning={onDiskWarning}
        sessionReady={sessionReady}
        canRunFullTextBackfill={canRunFullTextBackfill}
        onRunFullTextBackfill={() => void runFullTextBackfill()}
      />

      <HeavyPreviewConfirmDialog
        request={heavyPreviewConfirm}
        onConfirm={() => {
          if (!heavyPreviewConfirm) return
          const p = heavyPreviewConfirm
          setHeavyPreviewConfirm(null)
          void (async () => {
            if (p.viewer === 'link' && fileSources) {
              const openedTab = await tryOpenLinkTabFromPath(fileSources, p.path)
              if (openedTab) {
                setFileView((prev) => (prev?.viewer === 'link' ? null : prev))
                setSearchQuery('')
                return
              }
            }
            setFileView({
              viewer: p.viewer,
              path: p.path,
              name: p.name,
              id: p.id,
              size: p.size,
            })
            setSearchQuery('')
          })()
        }}
        onCancel={() => setHeavyPreviewConfirm(null)}
      />

      {newEt2TaskRequest && (
        <Et2NewTaskDialog
          open
          targetDirPath={newEt2TaskRequest.dirPath}
          onClose={() => setNewEt2TaskRequest(null)}
          onSubmit={finalizeNewEt2Task}
          scopeLabel={formatScopeLabel(newEt2TaskRequest.dirPath, manifest?.rootName)}
        />
      )}

      <FileContextMenu
        target={contextMenu}
        workspaceRootName={manifest?.rootName ?? 'Workspace'}
        onClose={() => setContextMenu(null)}
        hasSidecar={contextMenu ? hasSidecar(contextMenu.path) : false}
        canWrite={canWrite}
        onCreateOrEditMetadata={() => {
          if (!contextMenu) return
          openMetadata(contextMenu.path, contextMenu.name, contextMenu.id)
        }}
        onOpenViewer={(kind) => {
          if (!contextMenu) return
          openViewer(kind, contextMenu.path, contextMenu.name, contextMenu.id)
        }}
        canGitDiff={gitClient.canDiff}
        onGitDiff={() => {
          if (!contextMenu || contextMenu.kind !== 'file') return
          setGitDiffView({
            path: contextMenu.path,
            name: contextMenu.name,
            id: contextMenu.id,
          })
          setFileView(null)
        }}
        hasDirectoryReadme={
          contextMenu?.kind === 'directory'
            ? indexedFilePaths.has(directoryReadmePath(contextMenu.path))
            : false
        }
        onDirectoryReadme={() => {
          if (!contextMenu || contextMenu.kind !== 'directory') return
          void handleDirectoryReadme(contextMenu.path, contextMenu.id)
        }}
        onEt2NewTask={() => {
          if (!contextMenu || contextMenu.kind !== 'directory') return
          openNewEt2TaskWithDialog(contextMenu.path)
        }}
        onNewSubfolder={() => {
          if (!contextMenu || contextMenu.kind !== 'directory') return
          void handleNewFolder(contextMenu.path)
        }}
        onNewMarkdown={() => {
          if (!contextMenu || contextMenu.kind !== 'directory') return
          void handleNewMarkdown(contextMenu.path)
        }}
        onNewCsvFile={() => {
          if (!contextMenu || contextMenu.kind !== 'directory') return
          void handleNewCsvFile(contextMenu.path)
        }}
        onPasteFromClipboard={
          contextMenu?.kind === 'directory'
            ? () => void handlePasteFromClipboard(contextMenu.path)
            : undefined
        }
        onAggregateTasks={
          contextMenu?.kind === 'directory'
            ? () => {
                setAggregateTasksDir(contextMenu.path)
                setContextMenu(null)
              }
            : undefined
        }
        onOpenInScope={() => handleOpenContextInScope()}
        onRename={
          contextMenu && canWrite
            ? contextMenu.kind === 'file'
              ? () => void handleRenameFile(contextMenu.path, contextMenu.name)
              : contextMenu.path !== ''
                ? () => void handleRenameDirectory(contextMenu.path, contextMenu.name)
                : undefined
            : undefined
        }
        onDelete={
          contextMenu && (contextMenu.kind === 'file' || contextMenu.path !== '')
            ? () => void handleDeleteContextTarget()
            : undefined
        }
        bookmarked={
          contextMenu
            ? isBookmarked(
                contextMenu.path,
                contextMenu.kind === 'file' ? 'file' : 'scope',
              )
            : false
        }
        onOpenE2Editor={
          contextMenu?.kind === 'file' && isE2JsonPath(contextMenu.path) && canWrite
            ? () => openE2EditorTab(contextMenu.path)
            : undefined
        }
        onOpenEt2Editor={
          contextMenu?.kind === 'file' && isEt2JsonPath(contextMenu.path) && canWrite
            ? () => openEt2EditorTab(contextMenu.path)
            : undefined
        }
        onEditFolderDescription={
          contextMenu?.kind === 'file' && parentDirForReadmeFile(contextMenu.path) !== null
            ? () => {
                const dir = parentDirForReadmeFile(contextMenu.path)!
                const dirId =
                  manifest?.entries.find((e) => e.path === dir && e.kind === 'directory')?.id ??
                  contextMenu.id
                void handleDirectoryReadme(dir, dirId)
              }
            : undefined
        }
        onToggleBookmark={
          contextMenu
            ? () => {
                const kind = contextMenu.kind === 'file' ? 'file' : 'scope'
                toggleBookmark(contextMenu.path, kind, contextMenu.name)
                setContextMenu(null)
              }
            : undefined
        }
      />

      {vaultCreateParentPath !== null && (
        <VaultCreateDialog
          open
          parentLabel={vaultCreateParentPath || manifest?.rootName || 'Workspace'}
          onClose={() => setVaultCreateParentPath(null)}
          onSubmit={(values) => handleVaultCreateSubmit(vaultCreateParentPath, values)}
        />
      )}

      <VaultUnlockDialog
        open={vaultUnlockTarget !== null}
        vaultLabel={vaultUnlockTarget?.split('/').pop() ?? 'Tresor'}
        passwordHint={vaultUnlockPasswordHint}
        onClose={() => setVaultUnlockTarget(null)}
        onUnlock={handleVaultUnlock}
      />
    </div>
  )
}

export default App
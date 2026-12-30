import { startTransition, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { buildManifestFromRows } from '../lib/build-manifest'
import {
  fileSourcesFromRootHandle,
  beginProgressiveIndexFromHandle,
  DIRECTORY_PICKER_ID,
  requestDirectoryPermission,
  rowsFromFileList,
  supportsDirectoryPicker,
  walkDirectoryIndexInBackground,
} from '../lib/directory-picker'
import type { FileSourceStore } from '../lib/file-sources'
import {
  inferRBaseRootsFromMarkerEntries,
  mergeRBaseRootLists,
} from '../lib/r-base/rbase-roots'
import { inferVaultRootsFromMarkerEntries, mergeVaultRootLists } from '../lib/vault/vault-paths'
import { reconcileLockedVaultsInManifest } from '../lib/vault/vault-refresh'
import { lockAllVaults } from '../lib/vault/vault-session'
import { resetIdCounter } from '../lib/id'
import { searchEntries } from '../lib/search'
import { searchMetadataIndex } from '../lib/metadata-search-index'
import {
  et2SearchHitToIndexEntry,
  listEt2TaskPathsFromEntries,
  searchEt2Tasks,
} from '../lib/et2/et2-search'
import { isTaskFilePath, isTasksBundlePath } from '../lib/et2/paths'
import { isTskJsonPath } from '../lib/et2/tsk-paths'
import { isEntryInScope } from '../lib/workspace-scope'
import type { FileIndexManifest, IndexEntry, IndexingProgress, IndexNode } from '../types'
import { findNodeByPath, type RawFileRow } from '../lib/build-manifest'
import { rebuildManifestTreeFromEntries } from '../lib/manifest-sync-tree'
import {
  appendFileToManifest,
  appendRowsToManifestEntriesOnly,
} from '../lib/manifest-append'
import { buildManifestIndexes, collectEntriesInScope } from '../lib/manifest-index'
import { entryToShallowNode } from '../lib/manifest-children'
import { refreshScopeFromDisk } from '../lib/scope-refresh'
import { syncManifestIncrementally } from '../lib/incremental-manifest-sync'
import { removePathFromManifest } from '../lib/manifest-remove'
import { sidecarPathForFile } from '../lib/sidecar'
import {
  clearWorkspaceStorage,
  loadDirectoryHandle,
  loadWorkspaceSession,
  saveDirectoryHandle,
  saveWorkspaceSession,
  type WorkspaceSourceKind,
} from '../lib/workspace-persist'
import {
  backfillFullTextFromFsidxShards,
  mergeFulltextSearchBlobsIntoManifest,
} from '../lib/fulltext-index/backfill'
import { indexFullTextAfterSave } from '../lib/fulltext-index/index-on-save'
import { setFullTextIndexHandler } from '../lib/fulltext-index/registry'
import {
  FSIDX_WRITE_DENIED_MESSAGE,
  LEGACY_FILE_LIST_CAP_MESSAGE,
  LEGACY_FILE_LIST_MAX_FILES,
  createFsidxSearchClient,
  dirsNeededForPath,
  emptyWorkingManifest,
  entriesToDirChildren,
  et2CountsToMap,
  handleFsidxIO,
  hydrateManifestFromDirShards,
  hydratePathsFromDirShards,
  listDirectoryChildrenShallow,
  mergeDirShardIntoWorkingSet,
  probeFsidxWritable,
  readAllTokenShards,
  readDirShard,
  readEt2Index,
  readMeta,
  restoreManifestFromSession,
  shouldUseMemoryIndex,
  slimFromMeta,
  stripTreeForPersist,
  stubManifestFromSlim,
  indexEntryCount,
  shouldResumeIncompleteWalk,
  shouldRunBackgroundIncrementalSync,
  shouldRunFullTextBackfillAfterSync,
  syncFsidxIncrementally,
  walkDirectoryToFsidx,
  writeWalkMetaCheckpoint,
  WALK_META_CHECKPOINT_EVERY,
  writeDirShard,
  MEMORY_INDEX_MAX_ENTRIES,
  writeManifestToFsidx,
  type FsidxFileIO,
  type FsidxMeta,
} from '../lib/fsidx-on-disk'
import { sessionMatchesWorkspace } from '../lib/fsidx-on-disk/session-match'

function applySessionUi(
  session: {
    manifest: FileIndexManifest
    currentPath: string
    selectedId: string | null
  },
  setters: {
    setManifest: (m: FileIndexManifest) => void
    setCurrentPath: (p: string) => void
    setSelectedId: (id: string | null) => void
    setSearchQuery: (q: string) => void
  },
) {
  setters.setManifest(session.manifest)
  setters.setCurrentPath(session.currentPath ?? '')
  setters.setSelectedId(session.selectedId ?? null)
  setters.setSearchQuery('')
}

export function useFileIndex() {
  const [manifest, setManifest] = useState<FileIndexManifest | null>(null)
  const [fileSources, setFileSources] = useState<FileSourceStore | null>(null)
  const [sourceKind, setSourceKind] = useState<WorkspaceSourceKind | null>(null)
  const [needsFolderReconnect, setNeedsFolderReconnect] = useState(false)
  const [sessionReady, setSessionReady] = useState(false)
  const [progress, setProgress] = useState<IndexingProgress>({
    phase: 'idle',
    scanned: 0,
  })
  const [currentPath, setCurrentPath] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchTasksOnly, setSearchTasksOnly] = useState(false)
  const taskTitlesRef = useRef<Map<string, string>>(new Map())
  const [taskTitleGeneration, setTaskTitleGeneration] = useState(0)
  const persistTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const backgroundIndexGen = useRef(0)
  const incrementalSyncGen = useRef(0)
  const fullTextBackfillGen = useRef(0)
  const pendingIndexRows = useRef<RawFileRow[]>([])
  const indexFlushTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [indexMode, setIndexMode] = useState<'memory' | 'paged'>('memory')
  const [onDiskWarning, setOnDiskWarning] = useState<string | null>(null)
  const [et2TaskCountByDirState, setEt2TaskCountByDirState] = useState<Map<string, number>>(
    () => new Map(),
  )
  const [et2TaskPaths, setEt2TaskPaths] = useState<string[]>([])
  const [pagedSearchResults, setPagedSearchResults] = useState<IndexEntry[]>([])
  const ioRef = useRef<FsidxFileIO | null>(null)
  const lastMetaRef = useRef<FsidxMeta | null>(null)
  const searchClientRef = useRef(createFsidxSearchClient())
  const loadedDirsRef = useRef(new Set<string>())
  const indexModeRef = useRef<'memory' | 'paged'>('memory')
  indexModeRef.current = indexMode
  const manifestRef = useRef(manifest)
  manifestRef.current = manifest
  const fileSourcesRef = useRef(fileSources)
  fileSourcesRef.current = fileSources

  const manifestIndexes = useMemo(
    () =>
      manifest
        ? buildManifestIndexes(manifest.entries, {
            rbaseRoots: fileSources?.rbaseRoots,
            vaultRoots: fileSources?.vaultRoots,
          })
        : null,
    [manifest, fileSources?.rbaseRoots, fileSources?.vaultRoots],
  )

  const currentNode = useMemo(() => {
    if (!manifest || !manifestIndexes) return null
    const entry = manifestIndexes.byPath.get(currentPath)
    if (entry?.kind === 'directory') return entryToShallowNode(entry)
    if (entry?.kind === 'file') {
      const parentPath = entry.parentPath
      const parent = manifestIndexes.byPath.get(parentPath)
      return parent ? entryToShallowNode(parent) : manifest.tree
    }
    const legacy = findNodeByPath(manifest.tree, currentPath)
    return legacy
  }, [manifest, manifestIndexes, currentPath])

  const et2TaskHits = useMemo(() => {
    if (indexMode === 'paged') {
      return listEt2TaskPathsFromEntries(
        et2TaskPaths.map((p) => ({
          id: p,
          kind: 'file' as const,
          name: p.split('/').pop() ?? p,
          path: p,
          parentPath: p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '',
          depth: p.split('/').filter(Boolean).length,
          searchText: p.toLowerCase(),
        })),
      )
    }
    if (!manifest) return []
    return listEt2TaskPathsFromEntries(manifest.entries)
  }, [manifest, indexMode, et2TaskPaths])

  const registerTaskSearchTitles = useCallback((titles: Map<string, string>) => {
    taskTitlesRef.current = titles
    setTaskTitleGeneration((g) => g + 1)
  }, [])

  const searchResultsMemory = useMemo(() => {
    if (indexMode === 'paged') return [] as IndexEntry[]
    if (!manifest || !searchQuery.trim()) return []
    const scopedEntries = manifestIndexes
      ? collectEntriesInScope(manifestIndexes.byParent, currentPath)
      : manifest.entries.filter((e) => isEntryInScope(e.path, currentPath))
    const scopePathSet = new Set(scopedEntries.map((e) => e.path))
    const scopedEt2Hits = et2TaskHits.filter((h) => isEntryInScope(h.relativePath.split('#')[0], currentPath))
    const et2Hits = searchEt2Tasks(scopedEt2Hits, searchQuery, taskTitlesRef.current)
    const fromTasks = et2Hits.map(et2SearchHitToIndexEntry)

    const metadataSearchOpts = {
      query: searchQuery,
      scopePaths: scopePathSet,
    } as const

    if (searchTasksOnly) {
      const bundleFiles = (
        manifestIndexes
          ? searchMetadataIndex(
              manifestIndexes.metadataSearch,
              manifestIndexes.byPath,
              metadataSearchOpts,
            )
          : searchEntries(scopedEntries, { query: searchQuery })
      ).filter(
        (e) =>
          e.kind === 'file' &&
          (isTskJsonPath(e.path) || isTasksBundlePath(e.path) || isTaskFilePath(e.path)),
      )
      const seen = new Set(fromTasks.map((e) => e.path.split('#')[0]))
      for (const f of bundleFiles) {
        if (!seen.has(f.path)) {
          fromTasks.push(f)
          seen.add(f.path)
        }
      }
      return fromTasks
    }

    const fileResults = (
      manifestIndexes
        ? searchMetadataIndex(
            manifestIndexes.metadataSearch,
            manifestIndexes.byPath,
            metadataSearchOpts,
          )
        : searchEntries(scopedEntries, { query: searchQuery })
    ).filter(
      (e) =>
        !isTaskFilePath(e.path) &&
        !isTasksBundlePath(e.path) &&
        !isTskJsonPath(e.path),
    )
    const seen = new Set<string>()
    const merged: IndexEntry[] = []
    for (const e of [...fromTasks, ...fileResults]) {
      const key = e.path
      if (seen.has(key)) continue
      seen.add(key)
      merged.push(e)
    }
    return merged
  }, [
    indexMode,
    manifest,
    manifestIndexes,
    searchQuery,
    et2TaskHits,
    currentPath,
    searchTasksOnly,
    taskTitleGeneration,
  ])

  useEffect(() => {
    if (indexMode !== 'paged' || !searchQuery.trim()) {
      setPagedSearchResults([])
      return
    }
    let cancelled = false
    const scopedEt2Hits = et2TaskHits.filter((h) =>
      isEntryInScope(h.relativePath.split('#')[0], currentPath),
    )
    const et2Hits = searchEt2Tasks(scopedEt2Hits, searchQuery, taskTitlesRef.current)
    const fromTasks = et2Hits.map(et2SearchHitToIndexEntry)
    void searchClientRef.current
      .query({ query: searchQuery, scopePath: currentPath, limit: 200 })
      .then(async (paths) => {
        const io = ioRef.current
        const fileHits = io ? await hydratePathsFromDirShards(io, paths) : []
        const filtered = searchTasksOnly
          ? fileHits.filter(
              (e) =>
                e.kind === 'file' &&
                (isTskJsonPath(e.path) || isTasksBundlePath(e.path) || isTaskFilePath(e.path)),
            )
          : fileHits.filter(
              (e) =>
                !isTaskFilePath(e.path) &&
                !isTasksBundlePath(e.path) &&
                !isTskJsonPath(e.path),
            )
        const seen = new Set<string>()
        const merged: IndexEntry[] = []
        for (const e of [...fromTasks, ...filtered]) {
          if (seen.has(e.path)) continue
          seen.add(e.path)
          merged.push(e)
        }
        if (!cancelled) setPagedSearchResults(merged)
      })
    return () => {
      cancelled = true
    }
  }, [indexMode, searchQuery, currentPath, searchTasksOnly, et2TaskHits, taskTitleGeneration])

  const searchResults = indexMode === 'paged' ? pagedSearchResults : searchResultsMemory

  const indexedFilePaths = useMemo(
    () => manifestIndexes?.filePaths ?? new Set<string>(),
    [manifestIndexes],
  )

  const sidecarPaths = useMemo(() => {
    const set = new Set<string>()
    for (const path of indexedFilePaths) {
      const sidecar = sidecarPathForFile(path)
      if (indexedFilePaths.has(sidecar)) set.add(sidecar)
    }
    return set
  }, [indexedFilePaths])

  const hasSidecar = useCallback(
    (filePath: string) => sidecarPaths.has(sidecarPathForFile(filePath)),
    [sidecarPaths],
  )

  const registerSidecarFile = useCallback((row: RawFileRow): string | null => {
    let newId: string | null = null
    setManifest((m) => {
      if (!m) return m
      const updated = appendFileToManifest(m, row)
      newId = updated.entries.find((e) => e.path === row.relativePath)?.id ?? null
      const parent = row.relativePath.includes('/')
        ? row.relativePath.slice(0, row.relativePath.lastIndexOf('/'))
        : ''
      if (ioRef.current) void persistWorkingDirToDisk(parent, updated)
      return updated
    })
    return newId
  }, [])

  const removeIndexedPath = useCallback(
    (path: string, kind: 'file' | 'directory'): boolean => {
      let ok = false
      setManifest((m) => {
        if (!m) return m
        const updated = removePathFromManifest(m, path, kind)
        if (!updated) return m
        ok = true
        return updated
      })
      return ok
    },
    [],
  )

  const moveIndexedFile = useCallback(
    (fromPath: string, fileRow: RawFileRow, sidecarRow: RawFileRow | null): string | null => {
      let newId: string | null = null
      setManifest((m) => {
        if (!m) return m
        let updated = removePathFromManifest(m, fromPath, 'file')
        if (!updated) return m
        updated = appendFileToManifest(updated, fileRow)
        newId = updated.entries.find((e) => e.path === fileRow.relativePath)?.id ?? null
        if (sidecarRow) updated = appendFileToManifest(updated, sidecarRow)
        return updated
      })
      return newId
    },
    [],
  )

  const moveIndexedDirectory = useCallback(
    (
      fromDirPath: string,
      newDirPath: string,
      rows: RawFileRow[],
      selectionPath?: string | null,
    ): { newRootId: string | null; selectionId: string | null } => {
      let newRootId: string | null = null
      let selectionId: string | null = null
      setManifest((m) => {
        if (!m) return m
        let updated = removePathFromManifest(m, fromDirPath, 'directory')
        if (!updated) return m
        const sorted = [...rows].sort((a, b) => {
          const da = a.relativePath.split('/').length
          const db = b.relativePath.split('/').length
          if (da !== db) return da - db
          if (a.kind !== b.kind) return a.kind === 'directory' ? -1 : 1
          return a.relativePath.localeCompare(b.relativePath)
        })
        for (const row of sorted) {
          updated = appendFileToManifest(updated, row)
        }
        newRootId = updated.entries.find((e) => e.path === newDirPath)?.id ?? null
        if (selectionPath) {
          const from = fromDirPath.replace(/\\/g, '/')
          const sel = selectionPath.replace(/\\/g, '/')
          if (sel === from || sel.startsWith(`${from}/`)) {
            const remapped =
              sel === from
                ? newDirPath
                : `${newDirPath}/${sel.slice(from.length + 1)}`
            selectionId = updated.entries.find((e) => e.path === remapped)?.id ?? null
          }
        }
        return updated
      })
      return { newRootId, selectionId }
    },
    [],
  )

  const selectedNode = useMemo((): IndexNode | null => {
    if (!manifestIndexes || !selectedId) return null
    const entry = manifestIndexes.byId.get(selectedId)
    if (!entry) return null
    return findNodeByPath(manifest!.tree, entry.path) ?? entryToShallowNode(entry)
  }, [manifest, manifestIndexes, selectedId])

  const persistNow = useCallback(
    (
      m: FileIndexManifest,
      kind: WorkspaceSourceKind | null,
      path: string,
      sel: string | null,
      vaultRoots?: string[],
      rbaseRoots?: string[],
      rbaseEmbedDisabledRoots?: string[],
      fsmapEmbedDisabledRoots?: string[],
      onDiskMeta?: FsidxMeta | null,
    ) => {
      if (!kind) return
      const slim = onDiskMeta ? slimFromMeta(onDiskMeta) : undefined
      void saveWorkspaceSession({
        manifest: slim ? stubManifestFromSlim(slim) : stripTreeForPersist(m),
        slim,
        sourceKind: kind,
        currentPath: path,
        selectedId: sel,
        savedAt: new Date().toISOString(),
        vaultRoots,
        rbaseRoots,
        rbaseEmbedDisabledRoots,
        fsmapEmbedDisabledRoots,
      })
    },
    [],
  )

  const applyEt2FromDisk = useCallback(async (io: FsidxFileIO) => {
    const et2 = await readEt2Index(io)
    setEt2TaskCountByDirState(et2CountsToMap(et2.counts))
    setEt2TaskPaths(et2.taskPaths)
  }, [])

  const loadSearchShards = useCallback(async (io: FsidxFileIO) => {
    const shards = await readAllTokenShards(io)
    await searchClientRef.current.setShards(shards)
  }, [])

  const applyFullTextBackfill = useCallback(
    async (
      io: FsidxFileIO,
      meta: FsidxMeta,
      store: Extract<FileSourceStore, { kind: 'handles' }>,
      options?: {
        shouldAbort?: () => boolean
        onProgress?: (done: number, total: number) => void
      },
    ) => {
      const vaultRoots = store.vaultRoots ?? []
      const rbaseRoots = store.rbaseRoots ?? []
      return backfillFullTextFromFsidxShards({
        store,
        io,
        meta,
        searchOptions: { vaultRoots, rbaseRoots },
        onProgress: ({ done, total }) => options?.onProgress?.(done, total),
        shouldAbort: options?.shouldAbort,
      })
    },
    [],
  )

  const runFullTextBackfill = useCallback(async (): Promise<boolean> => {
    const io = ioRef.current
    const meta = lastMetaRef.current
    const store = fileSourcesRef.current
    if (!io || !meta || !store || store.kind !== 'handles') return false
    fullTextBackfillGen.current += 1
    const jobId = fullTextBackfillGen.current
    setProgress({ phase: 'indexing', scanned: 0, message: 'Volltext-Index…' })
    try {
      const backfill = await applyFullTextBackfill(io, meta, store, {
        shouldAbort: () => jobId !== fullTextBackfillGen.current,
        onProgress: (done, total) => {
          if (jobId !== fullTextBackfillGen.current) return
          setProgress({
            phase: 'indexing',
            scanned: done,
            total,
            message: 'Volltext-Index…',
          })
        },
      })
      if (jobId !== fullTextBackfillGen.current) return false
      await loadSearchShards(io)
      if (backfill.searchBlobByPath.size > 0) {
        setManifest((m) => {
          if (!m) return m
          const merged = mergeFulltextSearchBlobsIntoManifest(m, backfill.searchBlobByPath)
          return indexModeRef.current === 'memory'
            ? rebuildManifestTreeFromEntries(merged)
            : merged
        })
      }
      setProgress({
        phase: 'ready',
        scanned: backfill.indexed,
        message: undefined,
      })
      return true
    } catch (err) {
      if (jobId !== fullTextBackfillGen.current) return false
      if (err instanceof DOMException && err.name === 'AbortError') {
        setProgress({ phase: 'ready', scanned: 0 })
        return false
      }
      setProgress({
        phase: 'error',
        scanned: 0,
        message: err instanceof Error ? err.message : 'Volltext-Index fehlgeschlagen',
      })
      return false
    }
  }, [applyFullTextBackfill, loadSearchShards])

  const mergeLoadedShard = useCallback((shardPath: string, shard: { path: string; children: Parameters<typeof mergeDirShardIntoWorkingSet>[1]['children'] }) => {
    loadedDirsRef.current.add(shardPath)
    setManifest((m) => (m ? mergeDirShardIntoWorkingSet(m, shard) : m))
  }, [])

  const ensureDirLoaded = useCallback(
    (path: string) => {
      if (indexModeRef.current !== 'paged') return
      const io = ioRef.current
      if (!io || loadedDirsRef.current.has(path)) return
      void (async () => {
        const shard = await readDirShard(io, path)
        if (!shard) return
        mergeLoadedShard(path, shard)
      })()
    },
    [mergeLoadedShard],
  )

  const loadWorkingSetDirs = useCallback(
    async (io: FsidxFileIO, rootName: string, indexedAt: string, current: string) => {
      loadedDirsRef.current = new Set()
      let working = emptyWorkingManifest(rootName, indexedAt)
      for (const dir of dirsNeededForPath(current)) {
        const shard = await readDirShard(io, dir)
        if (!shard) continue
        loadedDirsRef.current.add(dir)
        working = mergeDirShardIntoWorkingSet(working, shard)
      }
      return working
    },
    [],
  )

  const runFsidxWalkJob = useCallback(
    async (
      rootHandle: FileSystemDirectoryHandle,
      io: FsidxFileIO,
      sourcesWithVaults: Extract<FileSourceStore, { kind: 'handles' }> & {
        vaultRoots: string[]
        rbaseRoots: string[]
        rbaseEmbedDisabledRoots?: string[]
      },
      vaultRoots: string[],
      rbaseRoots: string[],
      persistManifestStub: FileIndexManifest,
      ui: { currentPath: string; selectedId: string | null },
      opts: { runId: number; resume?: boolean; progressMessage?: string },
    ) => {
      const defaultStats = {
        files: 0,
        directories: 1,
        totalBytes: 0,
        maxDepth: 0,
      }
      let lastCheckpoint = 0
      let lastProgress = {
        scanned: lastMetaRef.current ? indexEntryCount(lastMetaRef.current) : 0,
        stats: lastMetaRef.current?.stats ?? defaultStats,
      }
      const progressMessage = opts.progressMessage ?? 'Hintergrund-Index (.fsidx)…'
      setProgress({
        phase: 'indexing',
        scanned: lastProgress.scanned,
        message: progressMessage,
      })
      try {
        const walkResult = await walkDirectoryToFsidx(rootHandle, io, {
          resume: opts.resume,
          onProgress: (p) => {
            lastProgress = p
            if (opts.runId !== backgroundIndexGen.current) return
            setProgress({
              phase: 'indexing',
              scanned: p.scanned,
              message: progressMessage,
            })
            if (p.scanned - lastCheckpoint >= WALK_META_CHECKPOINT_EVERY) {
              lastCheckpoint = p.scanned
              void writeWalkMetaCheckpoint(
                io,
                rootHandle.name,
                p.stats,
                vaultRoots,
                lastMetaRef.current,
              )
            }
            setManifest((m) => (m ? { ...m, stats: p.stats } : m))
          },
          onDirWritten: (shard) => {
            if (opts.runId !== backgroundIndexGen.current) return
            const entryCount =
              lastProgress.stats.files + lastProgress.stats.directories
            if (shard.path === '' || loadedDirsRef.current.has(shard.path)) {
              if (entryCount <= MEMORY_INDEX_MAX_ENTRIES) {
                startTransition(() => mergeLoadedShard(shard.path, shard))
              }
            }
          },
          shouldAbort: () => opts.runId !== backgroundIndexGen.current,
        })
        if (opts.runId !== backgroundIndexGen.current) return
        lastMetaRef.current = walkResult.meta
        const mergedVaults = mergeVaultRootLists(walkResult.vaultRoots, vaultRoots)
        const mergedRbase = mergeRBaseRootLists(walkResult.rbaseRoots, rbaseRoots)
        await applyEt2FromDisk(io)
        await loadSearchShards(io)
        const entryCount = indexEntryCount(walkResult.meta)
        const storeForBackfill = {
          ...sourcesWithVaults,
          vaultRoots: mergedVaults,
          rbaseRoots: mergedRbase,
        }
        let backfill = { searchBlobByPath: new Map<string, string>() }
        if (shouldRunFullTextBackfillAfterSync(entryCount, true)) {
          backfill = await applyFullTextBackfill(io, walkResult.meta, storeForBackfill, {
            shouldAbort: () => opts.runId !== backgroundIndexGen.current,
            onProgress: (done, total) => {
              if (opts.runId !== backgroundIndexGen.current) return
              setProgress({
                phase: 'indexing',
                scanned: done,
                total,
                message: 'Volltext-Index…',
              })
            },
          })
          await loadSearchShards(io)
        }
        let nextManifest: FileIndexManifest
        if (shouldUseMemoryIndex(entryCount)) {
          nextManifest = reconcileLockedVaultsInManifest(
            await hydrateManifestFromDirShards(io, walkResult.meta),
            mergedVaults,
          )
          setIndexMode('memory')
        } else {
          setIndexMode('paged')
          nextManifest = {
            ...(await loadWorkingSetDirs(
              io,
              walkResult.meta.rootName,
              walkResult.meta.indexedAt,
              ui.currentPath,
            )),
            stats: walkResult.meta.stats,
          }
        }
        if (backfill.searchBlobByPath.size > 0) {
          nextManifest = mergeFulltextSearchBlobsIntoManifest(
            nextManifest,
            backfill.searchBlobByPath,
          )
        }
        setManifest(
          shouldUseMemoryIndex(entryCount)
            ? rebuildManifestTreeFromEntries(nextManifest)
            : nextManifest,
        )
        setFileSources((fs) =>
          fs?.kind === 'handles'
            ? { ...fs, vaultRoots: mergedVaults, rbaseRoots: mergedRbase }
            : fs,
        )
        persistNow(
          persistManifestStub,
          'handles',
          ui.currentPath,
          ui.selectedId,
          mergedVaults,
          mergedRbase,
          sourcesWithVaults.rbaseEmbedDisabledRoots,
          sourcesWithVaults.fsmapEmbedDisabledRoots,
          walkResult.meta,
        )
        setProgress({
          phase: 'ready',
          scanned: entryCount,
          message: undefined,
        })
      } catch (err) {
        if (opts.runId !== backgroundIndexGen.current) return
        if (err instanceof DOMException && err.name === 'AbortError') return
        void writeWalkMetaCheckpoint(
          io,
          rootHandle.name,
          lastProgress.stats,
          vaultRoots,
          lastMetaRef.current,
        )
        setProgress({
          phase: 'error',
          scanned: lastProgress.scanned,
          message:
            err instanceof Error ? err.message : 'Hintergrund-Index fehlgeschlagen',
        })
      }
    },
    [
      applyEt2FromDisk,
      applyFullTextBackfill,
      loadSearchShards,
      loadWorkingSetDirs,
      mergeLoadedShard,
      persistNow,
    ],
  )

  const applyFsidxSyncResult = useCallback(
    async (
      result: { meta: FsidxMeta; changed: boolean; vaultRoots: string[] },
      io: FsidxFileIO,
      sources: Extract<FileSourceStore, { kind: 'handles' }> & {
        vaultRoots: string[]
        rbaseRoots: string[]
      },
      ui: { currentPath: string },
      persistCtx: {
        manifestStub: FileIndexManifest
        selectedId: string | null
        rbaseRoots: string[]
        rbaseEmbedDisabledRoots?: string[]
        fsmapEmbedDisabledRoots?: string[]
      },
      shouldAbort: () => boolean,
    ) => {
      lastMetaRef.current = result.meta
      await applyEt2FromDisk(io)
      let nextManifest: FileIndexManifest | null = null
      if (result.changed) {
        if (indexModeRef.current === 'memory') {
          nextManifest = await hydrateManifestFromDirShards(io, result.meta)
        } else {
          nextManifest = {
            ...(await loadWorkingSetDirs(
              io,
              result.meta.rootName,
              result.meta.indexedAt,
              ui.currentPath,
            )),
            stats: result.meta.stats,
          }
        }
        await loadSearchShards(io)
        const entryCount = indexEntryCount(result.meta)
        if (shouldRunFullTextBackfillAfterSync(entryCount, true)) {
          const backfill = await applyFullTextBackfill(io, result.meta, sources, {
            shouldAbort,
            onProgress: (done, total) => {
              if (shouldAbort()) return
              setProgress({
                phase: 'indexing',
                scanned: done,
                total,
                message: 'Volltext-Index…',
              })
            },
          })
          await loadSearchShards(io)
          if (backfill.searchBlobByPath.size > 0) {
            nextManifest = mergeFulltextSearchBlobsIntoManifest(
              nextManifest,
              backfill.searchBlobByPath,
            )
          }
        }
        if (nextManifest) {
          setManifest(
            indexModeRef.current === 'memory'
              ? rebuildManifestTreeFromEntries(nextManifest)
              : nextManifest,
          )
        }
      } else {
        await loadSearchShards(io)
      }
      persistNow(
        persistCtx.manifestStub,
        'handles',
        ui.currentPath,
        persistCtx.selectedId,
        result.vaultRoots,
        persistCtx.rbaseRoots,
        persistCtx.rbaseEmbedDisabledRoots,
        persistCtx.fsmapEmbedDisabledRoots,
        result.meta,
      )
      setProgress({
        phase: 'ready',
        scanned: result.meta.stats.files + result.meta.stats.directories,
      })
    },
    [applyEt2FromDisk, loadWorkingSetDirs, loadSearchShards, applyFullTextBackfill, persistNow],
  )

  const attachWorkspaceFromFsidxHandle = useCallback(
    async (
      handle: FileSystemDirectoryHandle,
      sources: Extract<FileSourceStore, { kind: 'handles' }> & {
        vaultRoots: string[]
        rbaseRoots: string[]
        rbaseEmbedDisabledRoots?: string[]
      },
      ui: { currentPath: string; selectedId: string | null },
      persistManifestStub: FileIndexManifest,
    ): Promise<boolean> => {
      const io = handleFsidxIO(handle)
      const meta = await readMeta(io)
      if (!meta || meta.rootName !== handle.name) return false

      ioRef.current = io
      lastMetaRef.current = meta
      lockAllVaults()

      const entryCount = meta.stats.files + meta.stats.directories
      const paged = !shouldUseMemoryIndex(entryCount)
      setIndexMode(paged ? 'paged' : 'memory')

      if (paged) {
        const working = await loadWorkingSetDirs(
          io,
          meta.rootName,
          meta.indexedAt,
          ui.currentPath,
        )
        setManifest({ ...working, stats: meta.stats })
      } else {
        const hydrated = await hydrateManifestFromDirShards(io, meta)
        setManifest(
          rebuildManifestTreeFromEntries(
            reconcileLockedVaultsInManifest(hydrated, sources.vaultRoots),
          ),
        )
      }

      setFileSources(sources)
      setSourceKind('handles')
      setCurrentPath(ui.currentPath)
      setSelectedId(ui.selectedId)
      setNeedsFolderReconnect(false)

      const willResumeWalk = shouldResumeIncompleteWalk(meta)
      const willIncrementalSync =
        !willResumeWalk && shouldRunBackgroundIncrementalSync(meta)
      if (!willResumeWalk && !willIncrementalSync) {
        setProgress({
          phase: 'ready',
          scanned: entryCount,
          message: undefined,
        })
      }

      void applyEt2FromDisk(io)
      void loadSearchShards(io)

      if (willResumeWalk) {
        backgroundIndexGen.current += 1
        const runId = backgroundIndexGen.current
        void runFsidxWalkJob(
          handle,
          io,
          sources,
          sources.vaultRoots,
          sources.rbaseRoots,
          persistManifestStub,
          ui,
          { runId, resume: true, progressMessage: 'Index wird fortgesetzt…' },
        )
        return true
      }

      if (!willIncrementalSync) {
        return true
      }

      incrementalSyncGen.current += 1
      const syncId = incrementalSyncGen.current
      setProgress({
        phase: 'indexing',
        scanned: entryCount,
        message: 'Inkrementelle Aktualisierung…',
      })

      void syncFsidxIncrementally(handle, io, meta, {
        onProgress: (scanned) => {
          if (syncId !== incrementalSyncGen.current) return
          setProgress({
            phase: 'indexing',
            scanned,
            message: 'Inkrementelle Aktualisierung…',
          })
        },
        shouldAbort: () => syncId !== incrementalSyncGen.current,
      })
        .then(async (result) => {
          if (syncId !== incrementalSyncGen.current) return
          await applyFsidxSyncResult(
            result,
            io,
            sources,
            ui,
            {
              manifestStub: persistManifestStub,
              selectedId: ui.selectedId,
              rbaseRoots: sources.rbaseRoots,
              rbaseEmbedDisabledRoots: sources.rbaseEmbedDisabledRoots,
              fsmapEmbedDisabledRoots: sources.fsmapEmbedDisabledRoots,
            },
            () => syncId !== incrementalSyncGen.current,
          )
        })
        .catch(() => {
          if (syncId !== incrementalSyncGen.current) return
          setProgress({
            phase: 'ready',
            scanned: meta.stats.files + meta.stats.directories,
          })
        })

      return true
    },
    [loadWorkingSetDirs, loadSearchShards, applyEt2FromDisk, applyFsidxSyncResult, runFsidxWalkJob],
  )

  const persistWorkingDirToDisk = useCallback(async (parentPath: string, manifestSnapshot: FileIndexManifest) => {
    const io = ioRef.current
    if (!io) return
    await writeDirShard(io, {
      path: parentPath,
      children: entriesToDirChildren(manifestSnapshot.entries, parentPath),
    })
  }, [])

  useEffect(() => {
    const client = searchClientRef.current
    return () => client.dispose()
  }, [])

  useEffect(() => {
    setFullTextIndexHandler(async (event) => {
      const m = manifestRef.current
      if (!m) return
      const entry = m.entries.find((e) => e.path === event.relativePath)
      const fs = fileSourcesRef.current
      await indexFullTextAfterSave({
        relativePath: event.relativePath,
        text: event.text,
        blob: event.blob,
        io: ioRef.current,
        indexMode: indexModeRef.current,
        entry,
        searchOptions: {
          rbaseRoots: fs?.rbaseRoots,
          vaultRoots: fs?.vaultRoots,
        },
        setManifest,
        reloadSearchShards: loadSearchShards,
      })
    })
    return () => setFullTextIndexHandler(null)
  }, [loadSearchShards])

  useEffect(() => {
    if (indexMode !== 'paged') return
    for (const dir of dirsNeededForPath(currentPath)) ensureDirLoaded(dir)
  }, [currentPath, indexMode, ensureDirLoaded])

  useEffect(() => {
    let cancelled = false
    const setters = { setManifest, setCurrentPath, setSelectedId, setSearchQuery }

    ;(async () => {
      setProgress({ phase: 'reading', scanned: 0, message: 'Letzte Sitzung wird geladen…' })
      try {
        const session = await loadWorkspaceSession()
        if (cancelled || !session) {
          setProgress({ phase: 'idle', scanned: 0 })
          return
        }

        setSourceKind(session.sourceKind)
        const restored = restoreManifestFromSession(session)
        applySessionUi({ ...session, manifest: restored }, setters)

        if (session.sourceKind === 'handles') {
          const handle = await loadDirectoryHandle()
          const sessionRootName = session.slim?.rootName ?? session.manifest.rootName
          if (handle && handle.name === sessionRootName && (await requestDirectoryPermission(handle))) {
            const io = handleFsidxIO(handle)
            ioRef.current = io
            let meta = await readMeta(io)
            if (!meta && session.manifest.entries.length > 0) {
              await writeManifestToFsidx(io, session.manifest, {
                vaultRoots: session.vaultRoots,
                rbaseRoots: session.rbaseRoots,
              })
              meta = await readMeta(io)
            }

            const vaultRoots = mergeVaultRootLists(
              session.vaultRoots ?? meta?.vaultRoots,
              inferVaultRootsFromMarkerEntries(session.manifest.entries.map((e) => e.path)),
            )
            const rbaseRoots = mergeRBaseRootLists(
              session.rbaseRoots ?? meta?.rbaseRoots,
              inferRBaseRootsFromMarkerEntries(session.manifest.entries.map((e) => e.path)),
            )
            const sources = {
              ...fileSourcesFromRootHandle(handle, vaultRoots, rbaseRoots),
              rbaseEmbedDisabledRoots: session.rbaseEmbedDisabledRoots ?? [],
              fsmapEmbedDisabledRoots: session.fsmapEmbedDisabledRoots ?? [],
            }

            if (meta && !cancelled) {
              lastMetaRef.current = meta
              lockAllVaults()
              const entryCount = meta.stats.files + meta.stats.directories
              const paged = !shouldUseMemoryIndex(entryCount)
              setIndexMode(paged ? 'paged' : 'memory')
              if (paged) {
                const working = await loadWorkingSetDirs(
                  io,
                  meta.rootName,
                  meta.indexedAt,
                  session.currentPath ?? '',
                )
                setManifest({ ...working, stats: meta.stats })
              } else {
                const hydrated = await hydrateManifestFromDirShards(io, meta)
                setManifest(
                  rebuildManifestTreeFromEntries(
                    reconcileLockedVaultsInManifest(hydrated, vaultRoots),
                  ),
                )
              }
              await applyEt2FromDisk(io)
              await loadSearchShards(io)
              setFileSources(sources)
              setNeedsFolderReconnect(false)
              persistNow(
                restored,
                'handles',
                session.currentPath ?? '',
                session.selectedId,
                vaultRoots,
                rbaseRoots,
                session.rbaseEmbedDisabledRoots,
                session.fsmapEmbedDisabledRoots,
                meta,
              )
              const sessionUi = {
                currentPath: session.currentPath ?? '',
                selectedId: session.selectedId ?? null,
              }
              const sourcesWithVaults = sources as Extract<
                FileSourceStore,
                { kind: 'handles' }
              > & {
                vaultRoots: string[]
                rbaseRoots: string[]
                rbaseEmbedDisabledRoots?: string[]
                fsmapEmbedDisabledRoots?: string[]
              }

              if (shouldResumeIncompleteWalk(meta)) {
                backgroundIndexGen.current += 1
                const runId = backgroundIndexGen.current
                void runFsidxWalkJob(
                  handle,
                  io,
                  sourcesWithVaults,
                  vaultRoots,
                  rbaseRoots,
                  restored,
                  sessionUi,
                  { runId, resume: true, progressMessage: 'Index wird fortgesetzt…' },
                )
                return
              }

              if (!shouldRunBackgroundIncrementalSync(meta)) {
                setProgress({
                  phase: 'ready',
                  scanned: entryCount,
                  message: undefined,
                })
                return
              }

              incrementalSyncGen.current += 1
              const syncId = incrementalSyncGen.current
              setProgress({
                phase: 'indexing',
                scanned: entryCount,
                message: 'Inkrementelle Aktualisierung…',
              })
              void syncFsidxIncrementally(handle, io, meta, {
                onProgress: (scanned) => {
                  if (cancelled || syncId !== incrementalSyncGen.current) return
                  setProgress({
                    phase: 'indexing',
                    scanned,
                    message: 'Inkrementelle Aktualisierung…',
                  })
                },
                shouldAbort: () => cancelled || syncId !== incrementalSyncGen.current,
              })
                .then(async (result) => {
                  if (cancelled || syncId !== incrementalSyncGen.current) return
                  await applyFsidxSyncResult(
                    result,
                    io,
                    sourcesWithVaults,
                    sessionUi,
                    {
                      manifestStub: restored,
                      selectedId: sessionUi.selectedId,
                      rbaseRoots,
                      rbaseEmbedDisabledRoots: session.rbaseEmbedDisabledRoots,
                      fsmapEmbedDisabledRoots: session.fsmapEmbedDisabledRoots,
                    },
                    () => cancelled || syncId !== incrementalSyncGen.current,
                  )
                })
                .catch(() => {
                  if (cancelled || syncId !== incrementalSyncGen.current) return
                  setProgress({
                    phase: 'ready',
                    scanned: entryCount,
                  })
                })
              return
            }

            if (!cancelled) {
              lockAllVaults()
              const reconciled = rebuildManifestTreeFromEntries(
                reconcileLockedVaultsInManifest(session.manifest, vaultRoots),
              )
              setManifest(reconciled)
              setFileSources(sources)
              setIndexMode('memory')
              setNeedsFolderReconnect(false)
              incrementalSyncGen.current += 1
              const syncId = incrementalSyncGen.current
              setProgress({
                phase: 'indexing',
                scanned: reconciled.entries.length,
                message: 'Inkrementelle Aktualisierung…',
              })
              const handleSources = sources as Extract<
                FileSourceStore,
                { kind: 'handles' }
              > & {
                vaultRoots: string[]
                rbaseRoots: string[]
              }
              void syncManifestIncrementally(reconciled, { ...handleSources, vaultRoots, rbaseRoots }, {
                onProgress: (scanned) => {
                  if (cancelled || syncId !== incrementalSyncGen.current) return
                  setProgress({
                    phase: 'indexing',
                    scanned,
                    message: 'Inkrementelle Aktualisierung…',
                  })
                },
                shouldAbort: () => cancelled || syncId !== incrementalSyncGen.current,
              })
                .then((next) => {
                  if (cancelled || syncId !== incrementalSyncGen.current) return
                  if (next) {
                    setManifest(next)
                    persistNow(
                      next,
                      'handles',
                      session.currentPath ?? '',
                      session.selectedId,
                      vaultRoots,
                      rbaseRoots,
                      session.rbaseEmbedDisabledRoots,
                      session.fsmapEmbedDisabledRoots,
                    )
                    setProgress({ phase: 'ready', scanned: next.entries.length })
                  } else {
                    setProgress({ phase: 'ready', scanned: reconciled.entries.length })
                  }
                })
                .catch(() => {
                  if (cancelled || syncId !== incrementalSyncGen.current) return
                  setProgress({ phase: 'ready', scanned: reconciled.entries.length })
                })
            }
            return
          }
        }

        if (!cancelled) {
          lockAllVaults()
          const vaultRoots = mergeVaultRootLists(
            session.vaultRoots,
            inferVaultRootsFromMarkerEntries(session.manifest.entries.map((e) => e.path)),
          )
          mergeRBaseRootLists(
            session.rbaseRoots,
            inferRBaseRootsFromMarkerEntries(session.manifest.entries.map((e) => e.path)),
          )
          const reconciled = rebuildManifestTreeFromEntries(
            reconcileLockedVaultsInManifest(session.manifest, vaultRoots),
          )
          setManifest(reconciled)
          setFileSources(null)
          setNeedsFolderReconnect(
            session.sourceKind === 'handles' || session.sourceKind === 'files',
          )
          setProgress({ phase: 'ready', scanned: reconciled.entries.length })
        }
      } catch (err) {
        if (!cancelled) {
          setProgress({
            phase: 'error',
            scanned: 0,
            message:
              err instanceof Error ? err.message : 'Wiederherstellung der Sitzung fehlgeschlagen',
          })
        }
      } finally {
        if (!cancelled) setSessionReady(true)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!manifest || !sourceKind) return
    if (progress.phase === 'indexing') return
    if (persistTimer.current) clearTimeout(persistTimer.current)
    persistTimer.current = setTimeout(() => {
      const vaultRoots =
        fileSources?.kind === 'handles' ? fileSources.vaultRoots : undefined
      const rbaseRoots =
        fileSources?.kind === 'handles' ? fileSources.rbaseRoots : undefined
      const rbaseEmbedDisabledRoots = fileSources?.rbaseEmbedDisabledRoots
      const fsmapEmbedDisabledRoots = fileSources?.fsmapEmbedDisabledRoots
      persistNow(
        manifest,
        sourceKind,
        currentPath,
        selectedId,
        vaultRoots,
        rbaseRoots,
        rbaseEmbedDisabledRoots,
        fsmapEmbedDisabledRoots,
        lastMetaRef.current,
      )
    }, 400)
    return () => {
      if (persistTimer.current) clearTimeout(persistTimer.current)
    }
  }, [manifest, sourceKind, currentPath, selectedId, fileSources, persistNow, progress.phase])

  const abortInFlightWorkspaceWork = useCallback(() => {
    backgroundIndexGen.current += 1
    incrementalSyncGen.current += 1
    if (persistTimer.current) clearTimeout(persistTimer.current)
    loadedDirsRef.current = new Set()
    void searchClientRef.current.setShards([])
    setEt2TaskCountByDirState(new Map())
    setEt2TaskPaths([])
  }, [])

  const runProgressiveIndexFromHandle = useCallback(
    async (directoryHandle: FileSystemDirectoryHandle, progressMessage?: string) => {
      abortInFlightWorkspaceWork()
      const runId = backgroundIndexGen.current
      setProgress({
        phase: 'reading',
        scanned: 0,
        message: progressMessage ?? 'Ordner wird geöffnet…',
      })
      setNeedsFolderReconnect(false)
      setOnDiskWarning(null)
      try {
      const { rootName, rootHandle, shallowRows, fileSources: sources } =
        await beginProgressiveIndexFromHandle(directoryHandle)

      const ioProbe = handleFsidxIO(rootHandle)
      const metaForMatch = await readMeta(ioProbe)

      lockAllVaults()
      let vaultRoots = mergeVaultRootLists(
        sources.vaultRoots,
        inferVaultRootsFromMarkerEntries(shallowRows.map((r) => r.relativePath)),
      )
      let rbaseRoots = mergeRBaseRootLists(
        sources.rbaseRoots,
        inferRBaseRootsFromMarkerEntries(shallowRows.map((r) => r.relativePath)),
      )
      const sourcesWithVaults = { ...sources, vaultRoots, rbaseRoots } as Extract<
        FileSourceStore,
        { kind: 'handles' }
      > & { vaultRoots: string[]; rbaseRoots: string[] }
      const initial = reconcileLockedVaultsInManifest(
        buildManifestFromRows(rootName, shallowRows),
        vaultRoots,
      )

      await saveDirectoryHandle(rootHandle)

      const session = await loadWorkspaceSession()
      const reuseNavigation = sessionMatchesWorkspace(session, rootName, metaForMatch)
      const ui = {
        currentPath: reuseNavigation ? (session?.currentPath ?? '') : '',
        selectedId: reuseNavigation ? (session?.selectedId ?? null) : null,
      }
      const persistStub = reuseNavigation && session
        ? restoreManifestFromSession(session)
        : initial

      const canWriteIndex = await probeFsidxWritable(rootHandle)
      if (canWriteIndex) {
        const reattached = await attachWorkspaceFromFsidxHandle(
          rootHandle,
          sourcesWithVaults,
          ui,
          persistStub,
        )
        if (reattached) {
          if (!reuseNavigation) {
            setCurrentPath('')
            setSelectedId(null)
            setSearchQuery('')
          }
          return
        }
      }

      setManifest(initial)
      setFileSources(sourcesWithVaults)
      setSourceKind('handles')
      setCurrentPath('')
      setSelectedId(null)
      setSearchQuery('')
      setProgress({
        phase: 'indexing',
        scanned: shallowRows.length,
        message: 'Hintergrund-Index für Suche und Baum…',
      })

      if (canWriteIndex) {
        const io = handleFsidxIO(rootHandle)
        ioRef.current = io
        setIndexMode('paged')
        const priorMeta = await readMeta(io)
        const resumeWalk = priorMeta?.indexIncomplete === true
        void runFsidxWalkJob(
          rootHandle,
          io,
          sourcesWithVaults,
          vaultRoots,
          rbaseRoots,
          initial,
          ui,
          {
            runId,
            resume: resumeWalk,
            progressMessage: resumeWalk
              ? 'Index wird fortgesetzt…'
              : 'Hintergrund-Index (.fsidx)…',
          },
        )
        return
      }

      setOnDiskWarning(FSIDX_WRITE_DENIED_MESSAGE)
      setIndexMode('memory')
      ioRef.current = null

      void walkDirectoryIndexInBackground(rootHandle, sourcesWithVaults, {
        onProgress: (scanned) => {
          if (runId !== backgroundIndexGen.current) return
          setProgress({
            phase: 'indexing',
            scanned,
            message: 'Hintergrund-Index für Suche und Baum…',
          })
        },
        onBatch: (batch) => {
          if (runId !== backgroundIndexGen.current) return
          pendingIndexRows.current.push(...batch)
          if (indexFlushTimer.current) return
          indexFlushTimer.current = setTimeout(() => {
            indexFlushTimer.current = null
            const chunk = pendingIndexRows.current
            pendingIndexRows.current = []
            if (chunk.length === 0) return
            startTransition(() => {
              setManifest((m) =>
                m ? appendRowsToManifestEntriesOnly(m, chunk) : m,
              )
            })
          }, 350)
        },
        shouldAbort: () => runId !== backgroundIndexGen.current,
      })
        .then((walkRoots) => {
          if (runId !== backgroundIndexGen.current) return
          if (indexFlushTimer.current) {
            clearTimeout(indexFlushTimer.current)
            indexFlushTimer.current = null
          }
          const tail = pendingIndexRows.current
          pendingIndexRows.current = []
          let mergedVaults: string[] = walkRoots.vaultRoots
          let mergedRbase: string[] = walkRoots.rbaseRoots
          setManifest((m) => {
            if (!m) return m
            let base = tail.length > 0 ? appendRowsToManifestEntriesOnly(m, tail) : m
            mergedVaults = mergeVaultRootLists(
              walkRoots.vaultRoots,
              inferVaultRootsFromMarkerEntries(base.entries.map((e) => e.path)),
            )
            mergedRbase = mergeRBaseRootLists(
              walkRoots.rbaseRoots,
              inferRBaseRootsFromMarkerEntries(base.entries.map((e) => e.path)),
            )
            const reconciled = rebuildManifestTreeFromEntries(
              reconcileLockedVaultsInManifest(base, mergedVaults),
            )
            persistNow(reconciled, 'handles', '', null, mergedVaults, mergedRbase)
            return reconciled
          })
          setFileSources((fs) =>
            fs?.kind === 'handles'
              ? {
                  ...fs,
                  vaultRoots: mergedVaults,
                  rbaseRoots: mergedRbase,
                }
              : fs,
          )
          setProgress((p) => ({
            phase: 'ready',
            scanned: p.scanned,
            message: undefined,
          }))
        })
        .catch((err) => {
          if (runId !== backgroundIndexGen.current) return
          if (err instanceof DOMException && err.name === 'AbortError') return
          setProgress({
            phase: 'error',
            scanned: 0,
            message:
              err instanceof Error ? err.message : 'Hintergrund-Index fehlgeschlagen',
          })
        })
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setProgress((p) => (p.phase === 'reading' ? { phase: 'idle', scanned: 0 } : p))
        return
      }
      setProgress({
        phase: 'error',
        scanned: 0,
        message: err instanceof Error ? err.message : 'Folder could not be indexed',
      })
    }
    },
    [persistNow, attachWorkspaceFromFsidxHandle, runFsidxWalkJob, abortInFlightWorkspaceWork],
  )

  const indexFromPicker = useCallback(async () => {
    try {
      setProgress({ phase: 'reading', scanned: 0, message: 'Ordner wird gewählt…' })
      const handle = await window.showDirectoryPicker({
        mode: 'readwrite',
        id: DIRECTORY_PICKER_ID,
      })
      await runProgressiveIndexFromHandle(handle)
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setProgress((p) => (p.phase === 'reading' ? { phase: 'idle', scanned: 0 } : p))
        return
      }
      setProgress({
        phase: 'error',
        scanned: 0,
        message: err instanceof Error ? err.message : 'Folder could not be indexed',
      })
    }
  }, [runProgressiveIndexFromHandle])

  const indexFromDirectoryHandle = useCallback(
    async (handle: FileSystemDirectoryHandle) => {
      if (!(await requestDirectoryPermission(handle))) {
        setProgress({
          phase: 'error',
          scanned: 0,
          message: 'Kein Zugriff auf den Ordner — Berechtigung verweigert.',
        })
        return
      }
      await runProgressiveIndexFromHandle(handle)
    },
    [runProgressiveIndexFromHandle],
  )

  const indexFromFileList = useCallback(
    (fileList: FileList, rootName: string) => {
      setProgress({ phase: 'building', scanned: 0, total: fileList.length })
      setNeedsFolderReconnect(false)
      resetIdCounter()
      const truncated = fileList.length > LEGACY_FILE_LIST_MAX_FILES
      const { rows, fileSources: sources } = rowsFromFileList(fileList, rootName)
      const built = buildManifestFromRows(rootName, rows)
      setManifest(built)
      setFileSources(sources)
      setSourceKind('files')
      setIndexMode('memory')
      ioRef.current = null
      setCurrentPath('')
      setSelectedId(null)
      setSearchQuery('')
      setOnDiskWarning(truncated ? LEGACY_FILE_LIST_CAP_MESSAGE : null)
      setProgress({
        phase: 'ready',
        scanned: rows.length,
        total: fileList.length,
        message: truncated ? LEGACY_FILE_LIST_CAP_MESSAGE : undefined,
      })
      void clearWorkspaceStorage().then(() => persistNow(built, 'files', '', null))
    },
    [persistNow],
  )

  const loadManifestJson = useCallback(
    (json: unknown) => {
      const data = json as FileIndexManifest
      if (data?.version !== 1 || !data.tree || !data.entries) {
        throw new Error('Invalid manifest: expected version 1 with tree and entries')
      }
      setManifest(data)
      setFileSources(null)
      setSourceKind('import')
      setNeedsFolderReconnect(false)
      setCurrentPath('')
      setSelectedId(null)
      setSearchQuery('')
      setProgress({ phase: 'ready', scanned: data.entries.length })
      void clearWorkspaceStorage().then(() => persistNow(data, 'import', '', null))
    },
    [persistNow],
  )

  const reconnectLastFolder = useCallback(async () => {
    setProgress({
      phase: 'reading',
      scanned: 0,
      message: 'Ordner wird wieder verbunden…',
    })
    try {
      const session = await loadWorkspaceSession()
      const handle = await loadDirectoryHandle()
      const rootName =
        manifest?.rootName ?? session?.slim?.rootName ?? session?.manifest.rootName
      const entriesForRoots =
        manifest?.entries ?? session?.manifest.entries ?? []
      if (!handle || !rootName || handle.name !== rootName) {
        setNeedsFolderReconnect(true)
        setProgress({
          phase: 'ready',
          scanned: manifest?.entries.length ?? session?.manifest.entries.length ?? 0,
        })
        return
      }
      if (!(await requestDirectoryPermission(handle))) {
        setNeedsFolderReconnect(true)
        setProgress({
          phase: 'ready',
          scanned: manifest?.entries.length ?? session?.manifest.entries.length ?? 0,
        })
        return
      }
      await saveDirectoryHandle(handle)
      lockAllVaults()

      const vaultRoots = mergeVaultRootLists(
        session?.vaultRoots,
        inferVaultRootsFromMarkerEntries(entriesForRoots.map((e) => e.path)),
      )
      const rbaseRoots = mergeRBaseRootLists(
        session?.rbaseRoots,
        inferRBaseRootsFromMarkerEntries(entriesForRoots.map((e) => e.path)),
      )
      const handleSources = {
        ...fileSourcesFromRootHandle(handle, vaultRoots, rbaseRoots),
        rbaseEmbedDisabledRoots: session?.rbaseEmbedDisabledRoots ?? [],
        fsmapEmbedDisabledRoots: session?.fsmapEmbedDisabledRoots ?? [],
      } as Extract<FileSourceStore, { kind: 'handles' }> & {
        vaultRoots: string[]
        rbaseRoots: string[]
        rbaseEmbedDisabledRoots?: string[]
        fsmapEmbedDisabledRoots?: string[]
      }
      const ui = {
        currentPath: session?.currentPath ?? currentPath,
        selectedId: session?.selectedId ?? selectedId,
      }
      const persistStub =
        manifest ??
        (session ? restoreManifestFromSession(session) : buildManifestFromRows(rootName, []))

      const attached = await attachWorkspaceFromFsidxHandle(
        handle,
        handleSources,
        ui,
        persistStub,
      )
      if (attached) return

      const reconciled = rebuildManifestTreeFromEntries(
        reconcileLockedVaultsInManifest(persistStub, vaultRoots),
      )
      setManifest(reconciled)
      setFileSources(handleSources)
      setSourceKind('handles')
      setCurrentPath(ui.currentPath)
      setSelectedId(ui.selectedId)
      setNeedsFolderReconnect(false)
      setProgress({ phase: 'ready', scanned: reconciled.entries.length })

      incrementalSyncGen.current += 1
      const syncId = incrementalSyncGen.current
      void syncManifestIncrementally(
        reconciled,
        { ...handleSources, vaultRoots, rbaseRoots },
        {
          onProgress: (scanned) => {
            if (syncId !== incrementalSyncGen.current) return
            setProgress({
              phase: 'indexing',
              scanned,
              message: 'Inkrementelle Aktualisierung…',
            })
          },
          shouldAbort: () => syncId !== incrementalSyncGen.current,
        },
      )
        .then((next) => {
          if (syncId !== incrementalSyncGen.current) return
          if (next) {
            setManifest(next)
            persistNow(
              next,
              'handles',
              ui.currentPath,
              ui.selectedId,
              vaultRoots,
              rbaseRoots,
              session?.rbaseEmbedDisabledRoots,
              session?.fsmapEmbedDisabledRoots,
            )
          }
          setProgress({
            phase: 'ready',
            scanned: (next ?? reconciled).entries.length,
          })
        })
        .catch(() => {
          if (syncId !== incrementalSyncGen.current) return
          setProgress({ phase: 'ready', scanned: reconciled.entries.length })
        })
    } catch (err) {
      setNeedsFolderReconnect(true)
      setProgress({
        phase: 'error',
        scanned: 0,
        message: err instanceof Error ? err.message : 'Verbindung zum Ordner fehlgeschlagen',
      })
    }
  }, [
    attachWorkspaceFromFsidxHandle,
    manifest,
    currentPath,
    selectedId,
    persistNow,
  ])

  const clearIndex = useCallback(() => {
    backgroundIndexGen.current += 1
    lockAllVaults()
    setManifest(null)
    setFileSources(null)
    setSourceKind(null)
    setNeedsFolderReconnect(false)
    setCurrentPath('')
    setSelectedId(null)
    setSearchQuery('')
    setProgress({ phase: 'idle', scanned: 0 })
    setIndexMode('memory')
    setOnDiskWarning(null)
    ioRef.current = null
    loadedDirsRef.current = new Set()
    void clearWorkspaceStorage()
  }, [])

  const replaceManifest = useCallback((next: FileIndexManifest) => {
    setManifest(next)
  }, [])

  const refreshCurrentScope = useCallback(async (): Promise<boolean> => {
    if (!manifest || !fileSources) return false
    if (fileSources.kind === 'handles' && ioRef.current && indexModeRef.current === 'paged') {
      const vaultRoots = [...(fileSources.vaultRoots ?? [])]
      const rows = await listDirectoryChildrenShallow(
        fileSources.root,
        currentPath,
        vaultRoots,
      )
      const shard = {
        path: currentPath,
        children: rows.map((r) => ({
          name: r.name,
          kind: r.kind,
          extension: r.kind === 'file' ? r.name.includes('.') ? r.name.slice(r.name.lastIndexOf('.') + 1) : undefined : undefined,
          size: r.size,
          lastModified: r.lastModified,
        })),
      }
      await writeDirShard(ioRef.current, shard)
      mergeLoadedShard(currentPath, shard)
      return true
    }
    const next = await refreshScopeFromDisk(manifest, currentPath, fileSources)
    if (!next) return false
    setManifest(next)
    if (ioRef.current) {
      await persistWorkingDirToDisk(currentPath, next)
    }
    return true
  }, [manifest, fileSources, currentPath, mergeLoadedShard, persistWorkingDirToDisk])

  return {
    manifest,
    manifestIndexes,
    fileSources,
    setFileSources,
    replaceManifest,
    progress,
    currentPath,
    setCurrentPath,
    currentNode,
    selectedId,
    setSelectedId,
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
    supportsFsPicker: supportsDirectoryPicker(),
    indexedFilePaths,
    hasSidecar,
    registerSidecarFile,
    removeIndexedPath,
    moveIndexedFile,
    moveIndexedDirectory,
    sessionReady,
    needsFolderReconnect,
    reconnectLastFolder,
    refreshCurrentScope,
    indexMode,
    ensureDirLoaded,
    onDiskWarning,
    et2TaskCountByDir: et2TaskCountByDirState,
    et2TaskPaths,
    sourceKind,
    runFullTextBackfill,
    canRunFullTextBackfill:
      sourceKind === 'handles' &&
      Boolean(manifest) &&
      !onDiskWarning &&
      progress.phase !== 'reading' &&
      progress.phase !== 'building' &&
      progress.phase !== 'indexing',
  }
}
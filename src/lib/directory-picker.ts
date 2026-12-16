import type { RawFileRow } from './build-manifest'
import type { FileSourceStore } from './file-sources'
import { resetIdCounter } from './id'
import { isVaultDirectory } from './vault/vault-detect'
import { VAULT_MARKER_FILENAME } from './vault/marker'
import { inferRBaseRootsFromMarkerEntries } from './r-base/rbase-roots'
import { inferVaultRootsFromMarkerEntries } from './vault/vault-paths'
import { setVaultOpaqueOnDiskCount } from './vault/vault-session'
import { isFsidxIndexPath, shouldIndexDirectoryName } from './fsidx-on-disk/ignore'
import { LEGACY_FILE_LIST_MAX_FILES } from './fsidx-on-disk/constants'

export const DIRECTORY_PICKER_ID = 'fsidx-root'

export function supportsDirectoryPicker(): boolean {
  return typeof window.showDirectoryPicker === 'function'
}

export async function requestDirectoryPermission(
  handle: FileSystemDirectoryHandle,
): Promise<boolean> {
  const current = await handle.queryPermission({ mode: 'readwrite' })
  if (current === 'granted') return true
  if (current === 'denied') return false
  return (await handle.requestPermission({ mode: 'readwrite' })) === 'granted'
}

function augmentVaultRootsFromRows(rows: RawFileRow[], vaultRoots: string[]): void {
  for (const root of inferVaultRootsFromMarkerEntries(rows.map((r) => r.relativePath))) {
    if (!vaultRoots.includes(root)) vaultRoots.push(root)
  }
}

function augmentRBaseRootsFromRows(rows: RawFileRow[], rbaseRoots: string[]): void {
  for (const root of inferRBaseRootsFromMarkerEntries(rows.map((r) => r.relativePath))) {
    if (!rbaseRoots.includes(root)) rbaseRoots.push(root)
  }
}

async function absorbVaultFolder(
  relativePath: string,
  dirHandle: FileSystemDirectoryHandle,
  rows: RawFileRow[],
  _handles: Map<string, FileSystemFileHandle>,
  vaultRoots: string[],
): Promise<void> {
  if (!vaultRoots.includes(relativePath)) vaultRoots.push(relativePath)

  let opaqueCount = 0
  for await (const [name] of dirHandle.entries()) {
    if (name !== VAULT_MARKER_FILENAME) opaqueCount++
  }
  setVaultOpaqueOnDiskCount(relativePath, opaqueCount)

  if (relativePath) {
    rows.push({
      relativePath,
      name: relativePath.split('/').pop() ?? relativePath,
      kind: 'directory',
    })
  }

  try {
    const marker = await dirHandle.getFileHandle(VAULT_MARKER_FILENAME)
    const markerPath = relativePath ? `${relativePath}/${VAULT_MARKER_FILENAME}` : VAULT_MARKER_FILENAME
    const file = await marker.getFile()
    rows.push({
      relativePath: markerPath,
      name: VAULT_MARKER_FILENAME,
      kind: 'file',
      size: file.size,
      lastModified: file.lastModified,
    })
  } catch {
    /* x-be Vault ohne fsidx-Marker */
  }
}

/** Nur Root-Handle; Datei-Handles werden bei Bedarf aufgelöst (schnelle Sitzungswiederherstellung). */
export function fileSourcesFromRootHandle(
  handle: FileSystemDirectoryHandle,
  vaultRoots: string[] = [],
  rbaseRoots: string[] = [],
): FileSourceStore & { vaultRoots: string[]; rbaseRoots: string[] } {
  return {
    kind: 'handles',
    rootName: handle.name,
    root: handle,
    handles: new Map(),
    vaultRoots,
    rbaseRoots,
  }
}

export type DirectoryWalkProgress = (scanned: number) => void

export async function fileSourcesFromDirectoryHandle(
  handle: FileSystemDirectoryHandle,
  onProgress?: DirectoryWalkProgress,
): Promise<FileSourceStore & { vaultRoots: string[]; rbaseRoots: string[] }> {
  const rows: RawFileRow[] = []
  const handles = new Map<string, FileSystemFileHandle>()
  const vaultRoots: string[] = []
  const rbaseRoots: string[] = []
  await walkDirectoryHandle(handle, '', rows, handles, vaultRoots, onProgress)
  augmentVaultRootsFromRows(rows, vaultRoots)
  augmentRBaseRootsFromRows(rows, rbaseRoots)
  return {
    kind: 'handles',
    rootName: handle.name,
    root: handle,
    handles,
    vaultRoots,
    rbaseRoots,
  }
}

export type DirectoryWalkBatch = (rows: RawFileRow[]) => void

export type DirectoryWalkOptions = {
  onBatch?: DirectoryWalkBatch
  batchSize?: number
  shouldAbort?: () => boolean
}

const INDEX_BATCH_SIZE = 800

async function resolveDirectoryHandle(
  root: FileSystemDirectoryHandle,
  relativeDir: string,
): Promise<FileSystemDirectoryHandle> {
  if (!relativeDir) return root
  let current = root
  for (const segment of relativeDir.split('/').filter(Boolean)) {
    current = await current.getDirectoryHandle(segment)
  }
  return current
}

/** Nur direkte Kinder eines Ordners (für Scope-Aktualisierung). */
export async function listDirectoryRowsAtHandle(
  root: FileSystemDirectoryHandle,
  dirPath: string,
  handles: Map<string, FileSystemFileHandle>,
  vaultRoots: string[],
): Promise<RawFileRow[]> {
  const rows: RawFileRow[] = []
  const dir = await resolveDirectoryHandle(root, dirPath)
  await listDirectoryShallow(dir, dirPath, rows, handles, vaultRoots)
  return rows
}

export type ProgressiveIndexBootstrap = {
  rootName: string
  rootHandle: FileSystemDirectoryHandle
  shallowRows: RawFileRow[]
  fileSources: FileSourceStore & {
    vaultRoots: string[]
    rbaseRoots: string[]
  }
}

/** Erste Index-Ebene für einen bekannten Ordner-Handle (Lesezeichen / Reconnect). */
export async function beginProgressiveIndexFromHandle(
  handle: FileSystemDirectoryHandle,
): Promise<ProgressiveIndexBootstrap> {
  resetIdCounter()
  const shallowRows: RawFileRow[] = []
  const handles = new Map<string, FileSystemFileHandle>()
  const vaultRoots: string[] = []
  const rbaseRoots: string[] = []
  await listDirectoryShallow(handle, '', shallowRows, handles, vaultRoots)
  augmentVaultRootsFromRows(shallowRows, vaultRoots)
  augmentRBaseRootsFromRows(shallowRows, rbaseRoots)
  return {
    rootName: handle.name,
    rootHandle: handle,
    shallowRows,
    fileSources: {
      kind: 'handles',
      rootName: handle.name,
      root: handle,
      handles,
      vaultRoots,
      rbaseRoots,
    },
  }
}

/** Ordnerpicker + nur erste Ebene (schnelles UI), Vollindex danach im Hintergrund. */
export async function pickDirectoryForProgressiveIndex(): Promise<ProgressiveIndexBootstrap> {
  const handle = await window.showDirectoryPicker({
    mode: 'readwrite',
    id: DIRECTORY_PICKER_ID,
  })
  return beginProgressiveIndexFromHandle(handle)
}

export async function walkDirectoryIndexInBackground(
  handle: FileSystemDirectoryHandle,
  fileSources: Extract<FileSourceStore, { kind: 'handles' }> & {
    vaultRoots: string[]
    rbaseRoots: string[]
  },
  callbacks: {
    onProgress?: DirectoryWalkProgress
    onBatch: DirectoryWalkBatch
    shouldAbort?: () => boolean
  },
): Promise<{ vaultRoots: string[]; rbaseRoots: string[] }> {
  const rows: RawFileRow[] = []
  const vaultRoots = [...(fileSources.vaultRoots ?? [])]
  const rbaseRoots = [...(fileSources.rbaseRoots ?? [])]
  await walkDirectoryHandle(
    handle,
    '',
    rows,
    fileSources.handles,
    vaultRoots,
    callbacks.onProgress,
    {
      onBatch: callbacks.onBatch,
      shouldAbort: callbacks.shouldAbort,
    },
  )
  augmentVaultRootsFromRows(rows, vaultRoots)
  augmentRBaseRootsFromRows(rows, rbaseRoots)
  return { vaultRoots, rbaseRoots }
}

export async function pickDirectoryWithFsApi(
  onProgress?: DirectoryWalkProgress,
): Promise<{
  rootName: string
  rows: RawFileRow[]
  fileSources: FileSourceStore
  rootHandle: FileSystemDirectoryHandle
}> {
  resetIdCounter()
  const handle = await window.showDirectoryPicker({
    mode: 'readwrite',
    id: DIRECTORY_PICKER_ID,
  })
  const rows: RawFileRow[] = []
  const handles = new Map<string, FileSystemFileHandle>()
  const vaultRoots: string[] = []
  const rbaseRoots: string[] = []
  await walkDirectoryHandle(handle, '', rows, handles, vaultRoots, onProgress)
  augmentVaultRootsFromRows(rows, vaultRoots)
  augmentRBaseRootsFromRows(rows, rbaseRoots)
  return {
    rootName: handle.name,
    rows,
    fileSources: {
      kind: 'handles',
      rootName: handle.name,
      root: handle,
      handles,
      vaultRoots,
      rbaseRoots,
    },
    rootHandle: handle,
  }
}

const WALK_YIELD_EVERY = 400

async function listDirectoryShallow(
  dirHandle: FileSystemDirectoryHandle,
  prefix: string,
  rows: RawFileRow[],
  handles: Map<string, FileSystemFileHandle>,
  vaultRoots: string[],
): Promise<void> {
  if (prefix === '' && (await isVaultDirectory(dirHandle))) {
    await absorbVaultFolder('', dirHandle, rows, handles, vaultRoots)
    return
  }

  for await (const [name, child] of dirHandle.entries()) {
    if (child.kind === 'directory' && !shouldIndexDirectoryName(name)) continue
    const relativePath = prefix ? `${prefix}/${name}` : name

    if (child.kind === 'directory') {
      if (await isVaultDirectory(child)) {
        await absorbVaultFolder(relativePath, child, rows, handles, vaultRoots)
        continue
      }
      rows.push({
        relativePath,
        name,
        kind: 'directory',
      })
    } else {
      rows.push({
        relativePath,
        name,
        kind: 'file',
      })
    }
  }
}

async function walkDirectoryHandle(
  dirHandle: FileSystemDirectoryHandle,
  prefix: string,
  rows: RawFileRow[],
  handles: Map<string, FileSystemFileHandle>,
  vaultRoots: string[],
  onProgress?: DirectoryWalkProgress,
  walkOptions?: DirectoryWalkOptions,
): Promise<void> {
  if (prefix === '' && (await isVaultDirectory(dirHandle))) {
    await absorbVaultFolder('', dirHandle, rows, handles, vaultRoots)
    return
  }

  let sinceYield = 0
  let batchFrom = rows.length
  const batchSize = walkOptions?.batchSize ?? INDEX_BATCH_SIZE

  const flushBatch = () => {
    if (!walkOptions?.onBatch || rows.length <= batchFrom) return
    walkOptions.onBatch(rows.slice(batchFrom))
    batchFrom = rows.length
  }

  const noteRowAdded = () => {
    if (rows.length - batchFrom >= batchSize) flushBatch()
  }

  const tickProgress = () => {
    if (onProgress) onProgress(rows.length)
    sinceYield = 0
    flushBatch()
  }

  const abortIfNeeded = () => {
    if (walkOptions?.shouldAbort?.()) throw new DOMException('Aborted', 'AbortError')
  }

  for await (const [name, child] of dirHandle.entries()) {
    abortIfNeeded()
    if (child.kind === 'directory' && !shouldIndexDirectoryName(name)) continue
    const relativePath = prefix ? `${prefix}/${name}` : name

    if (child.kind === 'directory') {
      if (await isVaultDirectory(child)) {
        await absorbVaultFolder(relativePath, child, rows, handles, vaultRoots)
        sinceYield++
        if (sinceYield >= WALK_YIELD_EVERY) {
          tickProgress()
          await new Promise((r) => setTimeout(r, 0))
        }
        continue
      }
      rows.push({
        relativePath,
        name,
        kind: 'directory',
      })
      noteRowAdded()
      sinceYield++
      if (sinceYield >= WALK_YIELD_EVERY) {
        tickProgress()
        await new Promise((r) => setTimeout(r, 0))
      }
      await walkDirectoryHandle(
        child,
        relativePath,
        rows,
        handles,
        vaultRoots,
        onProgress,
        walkOptions,
      )
    } else {
      rows.push({
        relativePath,
        name,
        kind: 'file',
      })
      noteRowAdded()
      sinceYield++
      if (sinceYield >= WALK_YIELD_EVERY) {
        tickProgress()
        await new Promise((r) => setTimeout(r, 0))
      }
    }
  }
  flushBatch()
}

/** Fallback for browsers without File System Access API */
export function rowsFromFileList(
  fileList: FileList,
  rootName: string,
): { rootName: string; rows: RawFileRow[]; fileSources: FileSourceStore } {
  resetIdCounter()
  const dirSet = new Set<string>()
  const rows: RawFileRow[] = []
  const files = new Map<string, File>()

  const allFiles = Array.from(fileList)
  const capped = allFiles.length > LEGACY_FILE_LIST_MAX_FILES
  const fileIter = capped ? allFiles.slice(0, LEGACY_FILE_LIST_MAX_FILES) : allFiles

  for (const file of fileIter) {
    const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath
    if (!rel) continue
    if (isFsidxIndexPath(rel) || rel.split('/').includes('.fsidx')) continue

    const parts = rel.split('/')
    parts.pop()
    let built = ''
    for (const segment of parts) {
      built = built ? `${built}/${segment}` : segment
      dirSet.add(built)
    }

    files.set(rel, file)
    rows.push({
      relativePath: rel,
      name: file.name,
      kind: 'file',
      size: file.size,
      lastModified: file.lastModified,
    })
  }

  for (const dirPath of dirSet) {
    const name = dirPath.split('/').pop() ?? dirPath
    rows.push({
      relativePath: dirPath,
      name,
      kind: 'directory',
    })
  }

  const paths = rows.map((r) => r.relativePath)
  return {
    rootName,
    rows,
    fileSources: {
      kind: 'files',
      rootName,
      files,
      vaultRoots: inferVaultRootsFromMarkerEntries(paths),
      rbaseRoots: inferRBaseRootsFromMarkerEntries(paths),
    },
  }
}
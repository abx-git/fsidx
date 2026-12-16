import {
  FSIDX_DIR_NAME,
  FSIDX_DIRS_SUBDIR,
  FSIDX_ET2_COUNTS_FILE,
  FSIDX_ET2_PATHS_FILE,
  FSIDX_JOURNAL_FILE,
  FSIDX_META_FILE,
  FSIDX_SEARCH_SUBDIR,
} from './constants'
import { dirShardFileName } from './path-hash'
import type { FsidxDirShard, FsidxEt2Index, FsidxJournalOp, FsidxMeta, FsidxTokenShard } from './types'
import { parseJournalLines, serializeJournalOp } from './journal'

export type FsidxFileIO = {
  readJson(relPath: string): Promise<unknown | undefined>
  writeJson(relPath: string, data: unknown): Promise<void>
  readText(relPath: string): Promise<string | undefined>
  appendText(relPath: string, text: string): Promise<void>
  writeText(relPath: string, text: string): Promise<void>
  list(relDir: string): Promise<string[]>
  remove(relPath: string): Promise<void>
}

export function memoryFsidxIO(): FsidxFileIO & { files: Map<string, string> } {
  const files = new Map<string, string>()
  const norm = (p: string) => p.replace(/^\/+/, '').replace(/\\/g, '/')
  return {
    files,
    async readJson(relPath) {
      const t = files.get(norm(relPath))
      if (t == null) return undefined
      return JSON.parse(t) as unknown
    },
    async writeJson(relPath, data) {
      files.set(norm(relPath), JSON.stringify(data))
    },
    async readText(relPath) {
      return files.get(norm(relPath))
    },
    async appendText(relPath, text) {
      const key = norm(relPath)
      files.set(key, (files.get(key) ?? '') + text)
    },
    async writeText(relPath, text) {
      files.set(norm(relPath), text)
    },
    async list(relDir) {
      const prefix = norm(relDir)
      const withSlash = prefix ? `${prefix}/` : ''
      const names = new Set<string>()
      for (const key of files.keys()) {
        if (prefix && key !== prefix && !key.startsWith(withSlash)) continue
        const rest = prefix ? key.slice(withSlash.length) : key
        if (!rest || rest.includes('/')) continue
        names.add(rest)
      }
      return [...names]
    },
    async remove(relPath) {
      files.delete(norm(relPath))
    },
  }
}

async function ensureDir(
  root: FileSystemDirectoryHandle,
  segments: string[],
): Promise<FileSystemDirectoryHandle> {
  let current = root
  for (const seg of segments) {
    current = await current.getDirectoryHandle(seg, { create: true })
  }
  return current
}

async function resolveDir(
  root: FileSystemDirectoryHandle,
  segments: string[],
  create: boolean,
): Promise<FileSystemDirectoryHandle | null> {
  let current = root
  for (const seg of segments) {
    try {
      current = await current.getDirectoryHandle(seg, create ? { create: true } : undefined)
    } catch {
      return null
    }
  }
  return current
}

export function handleFsidxIO(workspaceRoot: FileSystemDirectoryHandle): FsidxFileIO {
  const split = (relPath: string) => relPath.replace(/\\/g, '/').split('/').filter(Boolean)

  return {
    async readJson(relPath) {
      const parts = split(relPath)
      const name = parts.pop()
      if (!name) return undefined
      const dir = await resolveDir(workspaceRoot, parts, false)
      if (!dir) return undefined
      try {
        const handle = await dir.getFileHandle(name)
        const file = await handle.getFile()
        return JSON.parse(await file.text()) as unknown
      } catch {
        return undefined
      }
    },
    async writeJson(relPath, data) {
      const parts = split(relPath)
      const name = parts.pop()
      if (!name) return
      const dir = await ensureDir(workspaceRoot, parts)
      const handle = await dir.getFileHandle(name, { create: true })
      const writable = await handle.createWritable()
      await writable.write(JSON.stringify(data))
      await writable.close()
    },
    async readText(relPath) {
      const parts = split(relPath)
      const name = parts.pop()
      if (!name) return undefined
      const dir = await resolveDir(workspaceRoot, parts, false)
      if (!dir) return undefined
      try {
        const handle = await dir.getFileHandle(name)
        const file = await handle.getFile()
        return await file.text()
      } catch {
        return undefined
      }
    },
    async writeText(relPath, text) {
      const parts = split(relPath)
      const name = parts.pop()
      if (!name) return
      const dir = await ensureDir(workspaceRoot, parts)
      const handle = await dir.getFileHandle(name, { create: true })
      const writable = await handle.createWritable()
      await writable.write(text)
      await writable.close()
    },
    async appendText(relPath, text) {
      const parts = split(relPath)
      const name = parts.pop()
      if (!name) return
      const dir = await ensureDir(workspaceRoot, parts)
      const handle = await dir.getFileHandle(name, { create: true })
      const existing = await handle.getFile()
      const writable = await handle.createWritable({ keepExistingData: true })
      await writable.seek(existing.size)
      await writable.write(text)
      await writable.close()
    },
    async list(relDir) {
      const parts = split(relDir)
      const dir = await resolveDir(workspaceRoot, parts, false)
      if (!dir) return []
      const names: string[] = []
      for await (const [name] of dir.entries()) names.push(name)
      return names
    },
    async remove(relPath) {
      const parts = split(relPath)
      const name = parts.pop()
      if (!name) return
      const dir = await resolveDir(workspaceRoot, parts, false)
      if (!dir) return
      try {
        await dir.removeEntry(name)
      } catch {
        /* missing */
      }
    },
  }
}

export function fsidxRel(pathInsideFsidx: string): string {
  return `${FSIDX_DIR_NAME}/${pathInsideFsidx}`
}

export async function readMeta(io: FsidxFileIO): Promise<FsidxMeta | null> {
  const data = await io.readJson(fsidxRel(FSIDX_META_FILE))
  if (!data || typeof data !== 'object') return null
  const meta = data as FsidxMeta
  if (meta.format !== 1) return null
  return meta
}

export async function writeMeta(io: FsidxFileIO, meta: FsidxMeta): Promise<void> {
  await io.writeJson(fsidxRel(FSIDX_META_FILE), meta)
}

export async function readDirShard(io: FsidxFileIO, dirPath: string): Promise<FsidxDirShard | null> {
  const data = await io.readJson(fsidxRel(`${FSIDX_DIRS_SUBDIR}/${dirShardFileName(dirPath)}`))
  if (!data || typeof data !== 'object') return null
  const shard = data as FsidxDirShard
  if (!Array.isArray(shard.children)) return null
  return shard
}

export async function writeDirShard(io: FsidxFileIO, shard: FsidxDirShard): Promise<void> {
  await io.writeJson(fsidxRel(`${FSIDX_DIRS_SUBDIR}/${dirShardFileName(shard.path)}`), shard)
}

export async function appendJournal(io: FsidxFileIO, op: FsidxJournalOp): Promise<void> {
  await io.appendText(fsidxRel(FSIDX_JOURNAL_FILE), `${serializeJournalOp(op)}\n`)
}

export async function readJournalOps(io: FsidxFileIO): Promise<FsidxJournalOp[]> {
  const text = await io.readText(fsidxRel(FSIDX_JOURNAL_FILE))
  if (!text) return []
  return parseJournalLines(text)
}

export async function clearJournal(io: FsidxFileIO): Promise<void> {
  await io.writeText(fsidxRel(FSIDX_JOURNAL_FILE), '')
}

export async function clearSearchShards(io: FsidxFileIO): Promise<void> {
  const names = await io.list(fsidxRel(FSIDX_SEARCH_SUBDIR))
  for (const name of names) {
    await io.remove(fsidxRel(`${FSIDX_SEARCH_SUBDIR}/${name}`))
  }
}

export async function writeTokenShard(io: FsidxFileIO, shard: FsidxTokenShard): Promise<void> {
  await io.writeJson(fsidxRel(`${FSIDX_SEARCH_SUBDIR}/${shard.key}.json`), shard)
}

export async function readTokenShard(io: FsidxFileIO, key: string): Promise<FsidxTokenShard | null> {
  const data = await io.readJson(fsidxRel(`${FSIDX_SEARCH_SUBDIR}/${key}.json`))
  if (!data || typeof data !== 'object') return null
  return data as FsidxTokenShard
}

export async function readAllTokenShards(io: FsidxFileIO): Promise<FsidxTokenShard[]> {
  const names = await io.list(fsidxRel(FSIDX_SEARCH_SUBDIR))
  const shards: FsidxTokenShard[] = []
  for (const name of names) {
    if (!name.endsWith('.json')) continue
    const data = await io.readJson(fsidxRel(`${FSIDX_SEARCH_SUBDIR}/${name}`))
    if (data && typeof data === 'object') shards.push(data as FsidxTokenShard)
  }
  return shards
}

export async function writeEt2Index(io: FsidxFileIO, index: FsidxEt2Index): Promise<void> {
  await io.writeJson(fsidxRel(FSIDX_ET2_COUNTS_FILE), index.counts)
  await io.writeJson(fsidxRel(FSIDX_ET2_PATHS_FILE), index.taskPaths)
}

export async function readEt2Index(io: FsidxFileIO): Promise<FsidxEt2Index> {
  const countsRaw = await io.readJson(fsidxRel(FSIDX_ET2_COUNTS_FILE))
  const pathsRaw = await io.readJson(fsidxRel(FSIDX_ET2_PATHS_FILE))
  const counts =
    countsRaw && typeof countsRaw === 'object' && !Array.isArray(countsRaw)
      ? (countsRaw as Record<string, number>)
      : {}
  const taskPaths = Array.isArray(pathsRaw) ? (pathsRaw as string[]) : []
  return { counts, taskPaths }
}

export async function probeFsidxWritable(root: FileSystemDirectoryHandle): Promise<boolean> {
  try {
    const dir = await root.getDirectoryHandle(FSIDX_DIR_NAME, { create: true })
    const probe = await dir.getFileHandle('.write-probe', { create: true })
    const writable = await probe.createWritable()
    await writable.write('ok')
    await writable.close()
    try {
      await dir.removeEntry('.write-probe')
    } catch {
      /* ignore */
    }
    return true
  } catch {
    return false
  }
}

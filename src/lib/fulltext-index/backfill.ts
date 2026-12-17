import type { IndexEntry } from '../../types'
import type { FileSourceStore } from '../file-sources'
import { readBlobFromStore } from '../file-sources'
import { hydrateManifestFromDirShards } from '../fsidx-on-disk/hydrate'
import type { FsidxFileIO } from '../fsidx-on-disk/io'
import { upsertManyPathSearchBlobs } from '../fsidx-on-disk/incremental-fulltext-index'
import type { FsidxMeta } from '../fsidx-on-disk/types'
import type { MetadataSearchIndexOptions } from '../metadata-search-index'
import { isFullTextIndexCandidate } from './candidates'
import { extractFullTextFromBlob } from './extract'
import { buildFulltextSearchBlobForEntry } from './search-blob'

export type FullTextBackfillProgress = {
  done: number
  total: number
  path: string
}

export type FullTextBackfillResult = {
  indexed: number
  skipped: number
  failed: number
  /** Pfad → kombinierter Such-Blob (Metadaten + Inhalt). */
  searchBlobByPath: Map<string, string>
}

async function yieldToMain(): Promise<void> {
  await new Promise<void>((resolve) => {
    setTimeout(resolve, 0)
  })
}

export async function collectFullTextBackfillCandidates(
  entries: IndexEntry[],
): Promise<IndexEntry[]> {
  return entries.filter(
    (e) => e.kind === 'file' && isFullTextIndexCandidate(e.path, e.extension),
  )
}

export async function backfillFullTextTokenShards(input: {
  store: FileSourceStore
  io: FsidxFileIO
  entries: IndexEntry[]
  searchOptions?: MetadataSearchIndexOptions
  onProgress?: (p: FullTextBackfillProgress) => void
  shouldAbort?: () => boolean
}): Promise<FullTextBackfillResult> {
  const candidates = await collectFullTextBackfillCandidates(input.entries)
  const updates: { path: string; searchBlob: string }[] = []
  const searchBlobByPath = new Map<string, string>()
  let indexed = 0
  let skipped = 0
  let failed = 0
  const searchOptions = input.searchOptions ?? {}

  for (let i = 0; i < candidates.length; i++) {
    if (input.shouldAbort?.()) throw new DOMException('Aborted', 'AbortError')
    const entry = candidates[i]!
    input.onProgress?.({ done: i, total: candidates.length, path: entry.path })

    try {
      const blob = await readBlobFromStore(input.store, entry.path)
      const content = await extractFullTextFromBlob(entry.path, blob)
      if (content == null) {
        skipped++
        continue
      }
      const searchBlob = buildFulltextSearchBlobForEntry(entry, searchOptions, content)
      updates.push({ path: entry.path, searchBlob })
      searchBlobByPath.set(entry.path, searchBlob)
      indexed++
    } catch {
      failed++
    }

    if ((i + 1) % 8 === 0) await yieldToMain()
  }

  if (updates.length > 0) {
    await upsertManyPathSearchBlobs(input.io, updates)
  }

  input.onProgress?.({ done: candidates.length, total: candidates.length, path: '' })

  return { indexed, skipped, failed, searchBlobByPath }
}

export async function backfillFullTextFromFsidxShards(input: {
  store: FileSourceStore
  io: FsidxFileIO
  meta: FsidxMeta
  searchOptions?: MetadataSearchIndexOptions
  onProgress?: (p: FullTextBackfillProgress) => void
  shouldAbort?: () => boolean
}): Promise<FullTextBackfillResult> {
  const manifest = await hydrateManifestFromDirShards(input.io, input.meta)
  return backfillFullTextTokenShards({
    store: input.store,
    io: input.io,
    entries: manifest.entries,
    searchOptions: input.searchOptions,
    onProgress: input.onProgress,
    shouldAbort: input.shouldAbort,
  })
}

export function mergeFulltextSearchBlobsIntoManifest<T extends { entries: IndexEntry[] }>(
  manifest: T,
  searchBlobByPath: Map<string, string>,
): T {
  if (searchBlobByPath.size === 0) return manifest
  const entries = manifest.entries.map((e) => {
    const blob = searchBlobByPath.get(e.path)
    return blob ? { ...e, searchText: blob } : e
  })
  return { ...manifest, entries }
}
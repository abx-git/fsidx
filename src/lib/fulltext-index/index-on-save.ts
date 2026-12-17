import type { Dispatch, SetStateAction } from 'react'
import type { FileIndexManifest, IndexEntry } from '../../types'
import type { FsidxFileIO } from '../fsidx-on-disk/io'
import { upsertPathSearchBlob } from '../fsidx-on-disk/incremental-fulltext-index'
import { entryMetadataSearchBlob, type MetadataSearchIndexOptions } from '../metadata-search-index'
import { isFullTextIndexCandidate } from './candidates'
import {
  combineMetadataAndContentBlob,
  extractFullTextFromBlob,
  extractFullTextFromString,
} from './extract'

export async function indexFullTextAfterSave(input: {
  relativePath: string
  text?: string
  blob?: Blob
  io: FsidxFileIO | null
  indexMode: 'memory' | 'paged'
  entry: IndexEntry | undefined
  searchOptions: MetadataSearchIndexOptions
  setManifest: Dispatch<SetStateAction<FileIndexManifest | null>>
  reloadSearchShards: (io: FsidxFileIO) => Promise<void>
}): Promise<void> {
  const { relativePath, io, indexMode, entry, searchOptions, setManifest, reloadSearchShards } = input
  if (!entry || entry.kind !== 'file') return
  if (!isFullTextIndexCandidate(relativePath, entry.extension)) return

  let content: string | null = null
  if (input.text != null) {
    content = await extractFullTextFromString(relativePath, input.text)
  } else if (input.blob) {
    content = await extractFullTextFromBlob(relativePath, input.blob)
  }
  if (content == null) return

  const meta = entryMetadataSearchBlob(entry, searchOptions)
  const searchBlob = combineMetadataAndContentBlob(meta, content)

  if (io) {
    await upsertPathSearchBlob(io, relativePath, searchBlob)
    if (indexMode === 'paged') {
      await reloadSearchShards(io)
    }
  }

  setManifest((m) => {
    if (!m) return m
    const entries = m.entries.map((e) =>
      e.path === relativePath ? { ...e, searchText: searchBlob } : e,
    )
    return { ...m, entries }
  })
}
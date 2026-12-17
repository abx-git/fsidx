import type { IndexEntry } from '../../types'
import {
  entryMetadataSearchBlob,
  type MetadataSearchIndexOptions,
} from '../metadata-search-index'
import { combineMetadataAndContentBlob } from './extract'

export function buildFulltextSearchBlobForEntry(
  entry: IndexEntry,
  searchOptions: MetadataSearchIndexOptions,
  content: string,
): string {
  const meta = entryMetadataSearchBlob(entry, searchOptions)
  return combineMetadataAndContentBlob(meta, content)
}
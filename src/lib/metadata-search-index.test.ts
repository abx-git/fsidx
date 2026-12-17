import { describe, expect, it } from 'vitest'
import type { IndexEntry } from '../types'
import {
  buildMetadataSearchIndex,
  searchMetadataIndex,
  tokenizeMetadataBlob,
} from './metadata-search-index'

function entry(
  partial: Partial<IndexEntry> & Pick<IndexEntry, 'id' | 'path' | 'kind' | 'name'>,
): IndexEntry {
  const parentPath = partial.path.includes('/')
    ? partial.path.replace(/\/[^/]+$/, '')
    : ''
  return {
    parentPath,
    depth: partial.path.split('/').filter(Boolean).length,
    searchText: partial.name.toLowerCase(),
    ...partial,
  }
}

describe('metadata-search-index', () => {
  it('tokenizes path and name segments', () => {
    expect(tokenizeMetadataBlob('docs/readme.md file')).toEqual(
      expect.arrayContaining(['docs', 'readme', 'md', 'file']),
    )
  })

  it('finds files by metadata and R-Base tags', () => {
    const entries: IndexEntry[] = [
      entry({ id: '1', path: 'data', kind: 'directory', name: 'data' }),
      entry({ id: '2', path: 'data/report.pdf', kind: 'file', name: 'report.pdf', size: 1024 }),
      entry({ id: '3', path: 'notes', kind: 'directory', name: 'notes' }),
    ]
    const index = buildMetadataSearchIndex(entries, { rbaseRoots: ['data'] })
    const byPath = new Map(entries.map((e) => [e.path, e]))

    const pdfHits = searchMetadataIndex(index, byPath, { query: 'report' })
    expect(pdfHits.map((e) => e.path)).toEqual(['data/report.pdf'])

    const rbaseHits = searchMetadataIndex(index, byPath, { query: 'rbase' })
    expect(rbaseHits.map((e) => e.path)).toEqual(['data'])

    const scoped = searchMetadataIndex(index, byPath, {
      query: 'report',
      scopePaths: new Set(['notes', 'notes/x.md']),
    })
    expect(scoped).toHaveLength(0)
  })

  it('uses enriched searchText from incremental fulltext', () => {
    const entries: IndexEntry[] = [
      entry({
        id: '1',
        path: 'docs/guide.md',
        kind: 'file',
        name: 'guide.md',
        searchText: 'guide.md docs/guide.md file supersecretphrase',
      }),
    ]
    const index = buildMetadataSearchIndex(entries)
    const byPath = new Map(entries.map((e) => [e.path, e]))
    expect(searchMetadataIndex(index, byPath, { query: 'supersecretphrase' })).toHaveLength(1)
  })

  it('requires all query terms (AND)', () => {
    const entries: IndexEntry[] = [
      entry({ id: '1', path: 'a/b.md', kind: 'file', name: 'b.md' }),
    ]
    const index = buildMetadataSearchIndex(entries)
    const byPath = new Map(entries.map((e) => [e.path, e]))
    expect(searchMetadataIndex(index, byPath, { query: 'b md' })).toHaveLength(1)
    expect(searchMetadataIndex(index, byPath, { query: 'b missing' })).toHaveLength(0)
  })
})
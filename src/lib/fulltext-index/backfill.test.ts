import { describe, expect, it } from 'vitest'
import type { IndexEntry } from '../../types'
import { collectFullTextBackfillCandidates } from './backfill'

describe('collectFullTextBackfillCandidates', () => {
  it('keeps only fulltext-eligible files', async () => {
    const entries: IndexEntry[] = [
      {
        id: '1',
        kind: 'file',
        name: 'a.md',
        path: 'a.md',
        parentPath: '',
        depth: 1,
        searchText: 'a',
      },
      {
        id: '2',
        kind: 'file',
        name: 'x.pdf',
        path: 'x.pdf',
        parentPath: '',
        depth: 1,
        searchText: 'x',
      },
      {
        id: '3',
        kind: 'directory',
        name: 'dir',
        path: 'dir',
        parentPath: '',
        depth: 1,
        searchText: 'dir',
      },
    ]
    const candidates = await collectFullTextBackfillCandidates(entries)
    expect(candidates.map((e) => e.path)).toEqual(['a.md'])
  })
})
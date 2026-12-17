import { describe, expect, it } from 'vitest'
import {
  removePathFromTokenShard,
  upsertManyPathSearchBlobs,
  upsertPathSearchBlob,
} from './incremental-fulltext-index'
import { memoryFsidxIO, readAllTokenShards } from './io'

describe('incremental fulltext shards', () => {
  it('removePathFromTokenShard drops path only', () => {
    const next = removePathFromTokenShard(
      {
        key: 'ab',
        tokenToPaths: { hello: ['a.md', 'b.md'], world: ['a.md'] },
      },
      'a.md',
    )
    expect(next?.tokenToPaths).toEqual({ hello: ['b.md'] })
  })

  it('upsert replaces tokens for a path', async () => {
    const io = memoryFsidxIO()
    await upsertPathSearchBlob(io, 'notes/x.md', 'notes x.md alpha beta')
    await upsertPathSearchBlob(io, 'notes/x.md', 'notes x.md gamma')
    const shards = await readAllTokenShards(io)
    const pathsForGamma = shards.flatMap((s) =>
      Object.entries(s.tokenToPaths)
        .filter(([tok]) => tok.includes('gamma'))
        .flatMap(([, ps]) => ps),
    )
    expect(pathsForGamma).toContain('notes/x.md')
    const pathsForAlpha = shards.flatMap((s) =>
      Object.entries(s.tokenToPaths)
        .filter(([tok]) => tok.includes('alpha'))
        .flatMap(([, ps]) => ps),
    )
    expect(pathsForAlpha).not.toContain('notes/x.md')
  })

  it('upsertMany updates several paths in one pass', async () => {
    const io = memoryFsidxIO()
    await upsertPathSearchBlob(io, 'a.md', 'a md alpha')
    await upsertManyPathSearchBlobs(io, [
      { path: 'a.md', searchBlob: 'a md alpha body' },
      { path: 'b.md', searchBlob: 'b md beta body' },
    ])
    const shards = await readAllTokenShards(io)
    const pathsBody = shards.flatMap((s) =>
      Object.entries(s.tokenToPaths)
        .filter(([tok]) => tok.includes('body'))
        .flatMap(([, ps]) => ps),
    )
    expect(pathsBody).toEqual(expect.arrayContaining(['a.md', 'b.md']))
  })
})
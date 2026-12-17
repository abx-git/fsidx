import { describe, expect, it } from 'vitest'
import {
  removePathFromTokenShard,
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
})
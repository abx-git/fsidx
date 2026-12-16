import { describe, expect, it } from 'vitest'
import { shouldIndexDirectoryName, isFsidxIndexPath } from './ignore'
import { pathHash, tokenShardKey, dirShardFileName } from './path-hash'
import { ancestorDirPaths, entryIdForPath, parentPathOf } from './entry-id'
import { groupRowsIntoDirShards, dirChildToEntry, shardToEntries } from './dir-shard'
import {
  addPathToTokenBuilder,
  builderToTokenShards,
  createTokenShardBuilder,
  queryTokenShards,
} from './search-shards'
import { applyJournalOps, parseJournalLines, serializeJournalOp } from './journal'
import { shouldUseMemoryIndex } from './migrate'
import { MEMORY_INDEX_MAX_ENTRIES } from './constants'
import { mergeDirShardIntoWorkingSet, emptyWorkingManifest, dirsNeededForPath } from './working-set'
import { memoryFsidxIO, writeDirShard, readDirShard, writeMeta, readMeta } from './io'
import { writeManifestToFsidx } from './write-manifest'
import { hydrateManifestFromDirShards } from './hydrate'
import { buildManifestFromRows } from '../build-manifest'
import { slimFromMeta, stripTreeForPersist, stubManifestFromSlim } from './persist-session'
import { isEt2IndexPath, buildFsidxEt2Index, et2CountsToMap } from './et2-index'

describe('fsidx-on-disk ignore', () => {
  it('skips the .fsidx directory', () => {
    expect(shouldIndexDirectoryName('.fsidx')).toBe(false)
    expect(shouldIndexDirectoryName('src')).toBe(true)
    expect(isFsidxIndexPath('.fsidx/meta.json')).toBe(true)
    expect(isFsidxIndexPath('src/a.ts')).toBe(false)
  })
})

describe('path-hash', () => {
  it('is stable and filename-safe', () => {
    expect(pathHash('src/lib')).toBe(pathHash('src/lib'))
    expect(pathHash('src/lib')).not.toBe(pathHash('src/lib/'))
    expect(dirShardFileName('a/very/long/path')).toMatch(/^[0-9a-f]{16}\.json$/)
    expect(tokenShardKey('readme')).toBe('r')
    expect(tokenShardKey('123')).toBe('1')
    expect(tokenShardKey('_priv')).toBe('_')
  })
})

describe('dir shards', () => {
  it('groups rows by parent and sets hasSubdirs', () => {
    const grouped = groupRowsIntoDirShards([
      { relativePath: 'src', name: 'src', kind: 'directory' },
      { relativePath: 'src/a.ts', name: 'a.ts', kind: 'file' },
      { relativePath: 'src/lib', name: 'lib', kind: 'directory' },
      { relativePath: 'README.md', name: 'README.md', kind: 'file' },
    ])
    const root = grouped.get('') ?? []
    expect(root.map((c) => c.name).sort()).toEqual(['README.md', 'src'])
    expect(root.find((c) => c.name === 'src')?.hasSubdirs).toBe(true)
    const src = grouped.get('src') ?? []
    expect(src.find((c) => c.name === 'lib')?.hasSubdirs).toBe(false)
  })

  it('converts children to index entries with path ids', () => {
    const entry = dirChildToEntry('src', { name: 'a.ts', kind: 'file', extension: 'ts' })
    expect(entry.id).toBe('src/a.ts')
    expect(entry.parentPath).toBe('src')
    expect(entry.searchText).toContain('a.ts')
    expect(entryIdForPath('')).toBe('root')
    expect(parentPathOf('src/lib/a.ts')).toBe('src/lib')
    expect(ancestorDirPaths('a/b/c')).toEqual(['', 'a', 'a/b', 'a/b/c'])
  })
})

describe('search shards', () => {
  it('finds AND matches with a 200 cap', () => {
    const builder = createTokenShardBuilder()
    addPathToTokenBuilder(builder, 'readme md file docs/readme.md', 'docs/README.md')
    addPathToTokenBuilder(builder, 'notes md file notes/todo.md', 'notes/todo.md')
    addPathToTokenBuilder(builder, 'src ts file src/app.ts', 'src/app.ts')
    const shards = builderToTokenShards(builder)
    expect(queryTokenShards(shards, { query: 'readme' })).toEqual(['docs/README.md'])
    expect(queryTokenShards(shards, { query: 'md', limit: 200 }).sort()).toEqual([
      'docs/README.md',
      'notes/todo.md',
    ])
    expect(queryTokenShards(shards, { query: 'md', scopePath: 'notes' })).toEqual(['notes/todo.md'])
  })
})

describe('journal', () => {
  it('applies add/remove/replace', () => {
    const shards = new Map([['', [{ name: 'old.ts', kind: 'file' as const }]]])
    const text = [
      serializeJournalOp({ op: 'add', parent: '', child: { name: 'new.ts', kind: 'file' } }),
      serializeJournalOp({ op: 'remove', parent: '', name: 'old.ts' }),
    ].join('\n')
    applyJournalOps(shards, parseJournalLines(text))
    expect(shards.get('')?.map((c) => c.name)).toEqual(['new.ts'])
  })
})

describe('migrate + memory threshold', () => {
  it('uses memory index only under the cap', () => {
    expect(shouldUseMemoryIndex(10)).toBe(true)
    expect(shouldUseMemoryIndex(MEMORY_INDEX_MAX_ENTRIES)).toBe(true)
    expect(shouldUseMemoryIndex(MEMORY_INDEX_MAX_ENTRIES + 1)).toBe(false)
  })

  it('round-trips a manifest through shards', async () => {
    const manifest = buildManifestFromRows('proj', [
      { relativePath: 'src', name: 'src', kind: 'directory' },
      { relativePath: 'src/a.ts', name: 'a.ts', kind: 'file' },
      { relativePath: 'notes/task-a.tsk.json', name: 'task-a.tsk.json', kind: 'file' },
    ])
    const io = memoryFsidxIO()
    await writeManifestToFsidx(io, manifest)
    const meta = await readMeta(io)
    expect(meta?.rootName).toBe('proj')
    const src = await readDirShard(io, 'src')
    expect(src?.children.map((c) => c.name)).toEqual(['a.ts'])
    const hydrated = await hydrateManifestFromDirShards(io, meta!)
    expect(hydrated.entries.map((e) => e.path).sort()).toEqual(
      manifest.entries.map((e) => e.path).sort(),
    )
  })
})

describe('working set', () => {
  it('merges a dir shard without keeping siblings from another folder', () => {
    let m = emptyWorkingManifest('p', 't')
    m = mergeDirShardIntoWorkingSet(m, {
      path: '',
      children: [
        { name: 'src', kind: 'directory', hasSubdirs: true },
        { name: 'README.md', kind: 'file' },
      ],
    })
    m = mergeDirShardIntoWorkingSet(m, {
      path: 'src',
      children: [{ name: 'a.ts', kind: 'file', extension: 'ts' }],
    })
    expect(m.entries.map((e) => e.path).sort()).toEqual(['README.md', 'src', 'src/a.ts'])
    expect(dirsNeededForPath('src/lib')).toEqual(['', 'src', 'src/lib'])
    expect(shardToEntries({ path: 'src', children: [{ name: 'b.ts', kind: 'file' }] })[0]?.path).toBe(
      'src/b.ts',
    )
  })
})

describe('slim IDB session', () => {
  it('strips tree and restores from slim', () => {
    const manifest = buildManifestFromRows('p', [
      { relativePath: 'a.md', name: 'a.md', kind: 'file' },
    ])
    const stripped = stripTreeForPersist(manifest)
    expect(stripped.tree.children ?? []).toEqual([])
    expect(stripped.entries.length).toBe(1)
    const slim = slimFromMeta({
      format: 1,
      generator: 'fsidx',
      rootName: 'p',
      generation: 1,
      indexedAt: 't',
      lastFullWalkAt: 't',
      stats: manifest.stats,
    })
    const stub = stubManifestFromSlim(slim)
    expect(stub.entries).toEqual([])
    expect(stub.rootName).toBe('p')
  })
})

describe('et2 on-disk index', () => {
  it('counts tsk files up the tree', () => {
    expect(isEt2IndexPath('notes/a.tsk.json')).toBe(true)
    const idx = buildFsidxEt2Index(['notes/a.tsk.json', 'notes/sub/b.tsk.json'])
    const map = et2CountsToMap(idx.counts)
    expect(map.get('notes')).toBeGreaterThan(0)
    expect(idx.taskPaths).toHaveLength(2)
  })
})

describe('memory io', () => {
  it('writes and lists dir shards', async () => {
    const io = memoryFsidxIO()
    await writeDirShard(io, { path: '', children: [{ name: 'a', kind: 'directory' }] })
    await writeMeta(io, {
      format: 1,
      generator: 'fsidx',
      rootName: 'w',
      generation: 1,
      indexedAt: 't',
      lastFullWalkAt: 't',
      stats: { files: 0, directories: 2, totalBytes: 0, maxDepth: 1 },
    })
    expect(await readDirShard(io, ''))?.toMatchObject({ path: '' })
    expect((await readMeta(io))?.rootName).toBe('w')
  })
})

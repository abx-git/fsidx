import type { IndexEntry } from '../../types'
import { tokenizeMetadataBlob } from '../metadata-search-index'
import { normalizeQuery } from '../search'
import { tokenShardKey } from './path-hash'
import type { FsidxTokenShard } from './types'

export type TokenShardBuilder = Map<string, Map<string, Set<string>>>

export function createTokenShardBuilder(): TokenShardBuilder {
  return new Map()
}

export function addPathToTokenBuilder(builder: TokenShardBuilder, searchBlob: string, path: string): void {
  const seen = new Set<string>()
  for (const token of tokenizeMetadataBlob(searchBlob)) {
    if (seen.has(token)) continue
    seen.add(token)
    const key = tokenShardKey(token)
    let shard = builder.get(key)
    if (!shard) {
      shard = new Map()
      builder.set(key, shard)
    }
    let paths = shard.get(token)
    if (!paths) {
      paths = new Set()
      shard.set(token, paths)
    }
    paths.add(path)
  }
}

export function builderToTokenShards(builder: TokenShardBuilder): FsidxTokenShard[] {
  const out: FsidxTokenShard[] = []
  for (const [key, tokens] of builder) {
    const tokenToPaths: Record<string, string[]> = {}
    for (const [token, paths] of tokens) {
      tokenToPaths[token] = [...paths]
    }
    out.push({ key, tokenToPaths })
  }
  return out
}

export function mergeTokenShard(base: FsidxTokenShard, delta: FsidxTokenShard): FsidxTokenShard {
  const tokenToPaths = { ...base.tokenToPaths }
  for (const [token, paths] of Object.entries(delta.tokenToPaths)) {
    const existing = new Set(tokenToPaths[token] ?? [])
    for (const p of paths) existing.add(p)
    tokenToPaths[token] = [...existing]
  }
  return { key: base.key || delta.key, tokenToPaths }
}

function pathsMatchingTerm(shards: FsidxTokenShard[], term: string, scopePrefix: string): Set<string> {
  const out = new Set<string>()
  const inScope = (p: string) =>
    !scopePrefix || p === scopePrefix || p.startsWith(`${scopePrefix}/`)

  for (const shard of shards) {
    for (const [token, paths] of Object.entries(shard.tokenToPaths)) {
      if (!token.includes(term)) continue
      for (const p of paths) {
        if (inScope(p)) out.add(p)
      }
    }
  }
  return out
}

export type ShardSearchOptions = {
  query: string
  scopePath?: string
  limit?: number
}

/** AND over token shards (substring on tokens, same as in-memory metadata search). */
export function queryTokenShards(
  shards: FsidxTokenShard[],
  { query, scopePath = '', limit = 200 }: ShardSearchOptions,
): string[] {
  const q = normalizeQuery(query)
  if (!q) return []
  const terms = q.split(/\s+/).filter(Boolean)
  if (terms.length === 0) return []

  let candidate = pathsMatchingTerm(shards, terms[0]!, scopePath)
  for (let i = 1; i < terms.length; i++) {
    const next = pathsMatchingTerm(shards, terms[i]!, scopePath)
    candidate = new Set([...candidate].filter((p) => next.has(p)))
    if (candidate.size === 0) return []
  }

  const out: string[] = []
  for (const p of candidate) {
    out.push(p)
    if (out.length >= limit) break
  }
  return out
}

export function searchBlobForEntry(entry: Pick<IndexEntry, 'name' | 'path' | 'parentPath' | 'extension' | 'kind' | 'searchText'>): string {
  return (entry.searchText || `${entry.name} ${entry.path} ${entry.extension ?? ''} ${entry.kind}`).toLowerCase()
}

import type { IndexEntry } from '../types'
import { ET2_BOARD_SEARCH_TAGS, isEt2JsonPath } from './et2/et2-board-paths'
import { normalizeQuery } from './search'

/** Metadata-only search corpus (no file body reads). */
export type MetadataSearchIndex = {
  /** POSIX path → lowercased metadata search blob. */
  pathToSearchBlob: Map<string, string>
  /** Token → paths where that token appears in the blob (inverted index). */
  tokenToPaths: Map<string, Set<string>>
}

export type MetadataSearchIndexOptions = {
  rbaseRoots?: readonly string[]
  vaultRoots?: readonly string[]
}

const RBASE_SEARCH_TAGS = 'r-base rbase database workspace'
const VAULT_SEARCH_TAGS = 'vault tresor'

function normPath(p: string): string {
  return p.replace(/\\/g, '/')
}

/** Tokens from a search blob (path segments, name parts, tags, extension, …). */
export function tokenizeMetadataBlob(blob: string): string[] {
  const tokens: string[] = []
  for (const part of blob.split(/[^a-z0-9]+/)) {
    if (part) tokens.push(part)
  }
  return tokens
}

export function entryMetadataSearchBlob(
  entry: IndexEntry,
  options: MetadataSearchIndexOptions = {},
): string {
  const rbaseRoots = new Set((options.rbaseRoots ?? []).map(normPath))
  const vaultRoots = new Set((options.vaultRoots ?? []).map(normPath))
  const path = normPath(entry.path)
  return metadataSearchBlob(entry, {
    isRBaseRoot: rbaseRoots.has(path),
    isVaultRoot: vaultRoots.has(path),
  })
}

function metadataSearchBlob(
  entry: IndexEntry,
  flags: { isRBaseRoot: boolean; isVaultRoot: boolean },
): string {
  const parts = [
    entry.name,
    entry.path,
    entry.parentPath,
    entry.extension ?? '',
    entry.kind,
  ]
  if (entry.size != null) parts.push(String(entry.size))
  if (entry.kind === 'file' && isEt2JsonPath(entry.path)) parts.push(ET2_BOARD_SEARCH_TAGS)
  if (flags.isRBaseRoot) parts.push(RBASE_SEARCH_TAGS)
  if (flags.isVaultRoot) parts.push(VAULT_SEARCH_TAGS)
  return parts.join(' ').toLowerCase()
}

/**
 * Builds an in-memory inverted index from manifest entries plus declared R-Base / vault roots.
 * File contents are never read.
 */
export function buildMetadataSearchIndex(
  entries: IndexEntry[],
  options: MetadataSearchIndexOptions = {},
): MetadataSearchIndex {
  const rbaseRoots = new Set((options.rbaseRoots ?? []).map(normPath))
  const vaultRoots = new Set((options.vaultRoots ?? []).map(normPath))

  const pathToSearchBlob = new Map<string, string>()
  const tokenToPaths = new Map<string, Set<string>>()

  for (const entry of entries) {
    const path = normPath(entry.path)
    const meta = metadataSearchBlob(entry, {
      isRBaseRoot: rbaseRoots.has(path),
      isVaultRoot: vaultRoots.has(path),
    })
    const stored = entry.searchText?.trim()
    const blob = stored && stored.length > meta.length ? stored : meta
    pathToSearchBlob.set(path, blob)

    const seenTokens = new Set<string>()
    for (const token of tokenizeMetadataBlob(blob)) {
      if (seenTokens.has(token)) continue
      seenTokens.add(token)
      let set = tokenToPaths.get(token)
      if (!set) {
        set = new Set()
        tokenToPaths.set(token, set)
      }
      set.add(path)
    }
  }

  return { pathToSearchBlob, tokenToPaths }
}

export interface MetadataSearchOptions {
  query: string
  kind?: 'file' | 'directory' | 'all'
  limit?: number
  /** When set, only paths in this set are considered (e.g. current scope). */
  scopePaths?: ReadonlySet<string>
}

function pathsMatchingTerm(
  index: MetadataSearchIndex,
  term: string,
  scopePaths: ReadonlySet<string> | undefined,
): Set<string> {
  const out = new Set<string>()

  for (const [token, paths] of index.tokenToPaths) {
    if (!token.includes(term)) continue
    for (const p of paths) {
      if (scopePaths && !scopePaths.has(p)) continue
      out.add(p)
    }
  }

  if (out.size === 0) {
    for (const [p, blob] of index.pathToSearchBlob) {
      if (scopePaths && !scopePaths.has(p)) continue
      if (blob.includes(term)) out.add(p)
    }
  }

  return out
}

/** AND search over metadata index; resolves paths to entries via `entriesByPath`. */
export function searchMetadataIndex(
  index: MetadataSearchIndex,
  entriesByPath: Map<string, IndexEntry>,
  { query, kind = 'all', limit = 200, scopePaths }: MetadataSearchOptions,
): IndexEntry[] {
  const q = normalizeQuery(query)
  if (!q) return []

  const terms = q.split(/\s+/).filter(Boolean)
  if (terms.length === 0) return []

  let candidatePaths = pathsMatchingTerm(index, terms[0]!, scopePaths)
  for (let i = 1; i < terms.length; i++) {
    const termPaths = pathsMatchingTerm(index, terms[i]!, scopePaths)
    if (candidatePaths.size === 0 || termPaths.size === 0) {
      candidatePaths = new Set()
      break
    }
    candidatePaths = new Set([...candidatePaths].filter((p) => termPaths.has(p)))
  }

  const results: IndexEntry[] = []
  for (const path of candidatePaths) {
    const entry = entriesByPath.get(path)
    if (!entry) continue
    if (kind !== 'all' && entry.kind !== kind) continue
    const blob = index.pathToSearchBlob.get(path)
    if (blob && !terms.every((t) => blob.includes(t))) continue
    results.push(entry)
    if (results.length >= limit) break
  }

  return results
}
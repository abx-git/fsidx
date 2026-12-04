import { isDarkmarkProjectMarkerPath } from './darkmark-paths'

/** Relativer Pfad zum Darkmark-Workspace-Stamm (Ordner mit darkmark.project.json). */
export type DarkmarkRoots = Set<string>

export function inferDarkmarkRootsFromMarkerEntries(entryPaths: readonly string[]): string[] {
  const roots = new Set<string>()
  for (const raw of entryPaths) {
    const path = raw.replace(/\\/g, '/')
    if (!isDarkmarkProjectMarkerPath(path)) continue
    const slash = path.lastIndexOf('/')
    roots.add(slash < 0 ? '' : path.slice(0, slash))
  }
  return [...roots]
}

export function mergeDarkmarkRootLists(
  persisted: string[] | undefined,
  inferred: string[],
  explicit?: string[],
): string[] {
  const set = new Set<string>()
  for (const r of persisted ?? []) set.add(r.replace(/\\/g, '/'))
  for (const r of inferred) set.add(r)
  for (const r of explicit ?? []) set.add(r.replace(/\\/g, '/'))
  return [...set]
}

export function darkmarkRootForPath(path: string, darkmarkRoots: DarkmarkRoots): string | null {
  const norm = path.replace(/\\/g, '/')
  if (darkmarkRoots.has('')) {
    if (norm === '' || !norm.includes('/')) return ''
  }
  let best: string | null = null
  for (const root of darkmarkRoots) {
    if (root === '') continue
    if (norm === root || norm.startsWith(`${root}/`)) {
      if (!best || root.length > best.length) best = root
    }
  }
  return best
}

export function isPathInDarkmarkWorkspace(path: string, darkmarkRoots: DarkmarkRoots): boolean {
  return darkmarkRootForPath(path, darkmarkRoots) !== null
}
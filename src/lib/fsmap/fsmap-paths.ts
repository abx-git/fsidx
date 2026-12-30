export const FSMAP_CONFIG_FILENAME = 'fsmap.config.json'
export const FSMAP_MAP_DIR_DEFAULT = '_map'
export const FSMAP_MAP_CONFIG_FILENAME = 'map.config.json'

/** Relativer Pfad zu `map.config.json` unter dem gewählten Scope. */
export function mapConfigPathForScope(scopePath: string, mapDir = FSMAP_MAP_DIR_DEFAULT): string {
  const norm = scopePath.replace(/\\/g, '/').replace(/^\/+/, '').replace(/\/+$/, '')
  const base = mapDir.replace(/^\/+|\/+$/g, '')
  const tail = `${base}/${FSMAP_MAP_CONFIG_FILENAME}`
  return norm ? `${norm}/${tail}` : tail
}

/** z. B. `_map/map.config.json` */
export function isFsmapMapConfigPath(path: string): boolean {
  const norm = path.replace(/\\/g, '/')
  return norm.endsWith(`/${FSMAP_MAP_CONFIG_FILENAME}`) && norm.includes('/')
}

/** Workspace-Stamm, der die Kartenkonfiguration enthält. */
export function fsmapRootFromMapConfigPath(path: string): string {
  const norm = path.replace(/\\/g, '/')
  const idx = norm.indexOf(`/${FSMAP_MAP_CONFIG_FILENAME}`)
  if (idx < 0) return ''
  const mapDir = norm.slice(0, idx)
  const slash = mapDir.lastIndexOf('/')
  return slash < 0 ? '' : mapDir.slice(0, slash)
}

export function isFsmapConfigMarkerPath(path: string): boolean {
  const norm = path.replace(/\\/g, '/')
  return norm === FSMAP_CONFIG_FILENAME || norm.endsWith(`/${FSMAP_CONFIG_FILENAME}`)
}

export function fsmapRootFromConfigMarkerPath(path: string): string {
  const norm = path.replace(/\\/g, '/')
  const slash = norm.lastIndexOf('/')
  return slash < 0 ? '' : norm.slice(0, slash)
}

export function inferFsmapRootsFromMarkerEntries(entryPaths: readonly string[]): string[] {
  const roots = new Set<string>()
  for (const raw of entryPaths) {
    const path = raw.replace(/\\/g, '/')
    if (isFsmapMapConfigPath(path)) {
      roots.add(fsmapRootFromMapConfigPath(path))
      continue
    }
    if (isFsmapConfigMarkerPath(path)) {
      roots.add(fsmapRootFromConfigMarkerPath(path))
    }
  }
  return [...roots]
}

export function mergeFsmapRootLists(
  persisted: string[] | undefined,
  inferred: string[],
): string[] {
  const set = new Set<string>()
  for (const r of persisted ?? []) set.add(r.replace(/\\/g, '/'))
  for (const r of inferred) set.add(r)
  return [...set]
}

export function scopeFsmapRoot(scopePath: string, fsmapRoots: readonly string[]): string | null {
  if (fsmapRoots.includes('')) return ''
  const norm = scopePath.replace(/\\/g, '/')
  let best: string | null = null
  for (const root of fsmapRoots) {
    if (norm === root || norm.startsWith(`${root}/`)) {
      if (!best || root.length > best.length) best = root
    }
  }
  return best
}
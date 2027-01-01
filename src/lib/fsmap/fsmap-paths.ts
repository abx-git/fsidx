import {
  fsmapProjectDirFromSidecarPath,
  gpkgNameFromSidecar,
  isFsmapSidecarPath,
  sidecarNameForGpkg,
} from './fsmap-sidecar'

export { sidecarNameForGpkg, gpkgNameFromSidecar, isFsmapSidecarPath }

/** Relativer Pfad zur Sidecar neben der GeoPackage im Scope. */
export function defaultGpkgBasenameInScope(scopePath: string): string {
  const leaf = scopePath.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '').split('/').pop()
  return leaf ? `${leaf}.gpkg` : 'lageplan.gpkg'
}

export function sidecarPathInScope(scopePath: string, gpkgBasename = defaultGpkgBasenameInScope(scopePath)): string {
  const norm = scopePath.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '')
  const sidecar = sidecarNameForGpkg(gpkgBasename)
  return norm ? `${norm}/${sidecar}` : sidecar
}

export function gpkgPathInScope(scopePath: string, gpkgBasename = defaultGpkgBasenameInScope(scopePath)): string {
  const norm = scopePath.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '')
  return norm ? `${norm}/${gpkgBasename}` : gpkgBasename
}

export function inferFsmapProjectDirsFromEntries(entryPaths: readonly string[]): string[] {
  const dirs = new Set<string>()
  for (const raw of entryPaths) {
    const path = raw.replace(/\\/g, '/')
    if (!isFsmapSidecarPath(path)) continue
    const gpkg = gpkgNameFromSidecar(path)
    if (!gpkg) continue
    dirs.add(fsmapProjectDirFromSidecarPath(path))
  }
  return [...dirs]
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
  const norm = scopePath.replace(/\\/g, '/').replace(/\/+$/, '')
  let best: string | null = null
  for (const root of fsmapRoots) {
    const r = root.replace(/\\/g, '/')
    if (norm === r || (r !== '' && norm.startsWith(`${r}/`))) {
      if (!best || r.length > best.length) best = r
    }
    if (r === '' && norm === '') best = ''
  }
  return best
}

/** GeoPackage-Dateiname im aktiven Projektordner (Sidecar im selben Ordner). */
export function primaryGpkgNameForProjectDir(
  projectDir: string,
  entryPaths: readonly string[],
): string | null {
  const prefix = projectDir ? `${projectDir.replace(/\\/g, '/').replace(/\/+$/, '')}/` : ''
  for (const raw of entryPaths) {
    const path = raw.replace(/\\/g, '/')
    if (!path.startsWith(prefix) && projectDir !== '') continue
    if (!isFsmapSidecarPath(path)) continue
    return gpkgNameFromSidecar(path)
  }
  return null
}
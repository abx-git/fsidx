export const FSMAP_SIDECAR_SUFFIX = '.fsmap.json'

export function sidecarNameForGpkg(gpkgFileName: string): string {
  const base = gpkgFileName.replace(/\.gpkg$/i, '')
  return `${base}${FSMAP_SIDECAR_SUFFIX}`
}

export function gpkgNameFromSidecar(sidecarPath: string): string | null {
  const norm = sidecarPath.replace(/\\/g, '/')
  const slash = norm.lastIndexOf('/')
  const name = slash >= 0 ? norm.slice(slash + 1) : norm
  if (!name.endsWith(FSMAP_SIDECAR_SUFFIX)) return null
  const base = name.slice(0, -FSMAP_SIDECAR_SUFFIX.length)
  return base ? `${base}.gpkg` : null
}

export function isFsmapSidecarPath(path: string): boolean {
  return path.replace(/\\/g, '/').toLowerCase().endsWith(FSMAP_SIDECAR_SUFFIX)
}

/** Ordner, der GeoPackage + Sidecar enthält (relativer Pfad oder "" für Stamm). */
export function fsmapProjectDirFromSidecarPath(sidecarPath: string): string {
  const norm = sidecarPath.replace(/\\/g, '/')
  const slash = norm.lastIndexOf('/')
  return slash < 0 ? '' : norm.slice(0, slash)
}
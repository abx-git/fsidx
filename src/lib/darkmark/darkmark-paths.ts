import { DARKMARK_MARKER_FILENAME } from './marker'

/** R-Base-paralleles Projekt-Marker im Workspace-Stamm. */
export const DARKMARK_PROJECT_FILENAME = 'darkmark.project.json'

const DARKMARK_DOTDIR_PROJECT_SUFFIX = '/.darkmark/project.json'

function pathBasenameLower(path: string): string {
  const norm = path.replace(/\\/g, '/')
  const slash = norm.lastIndexOf('/')
  const base = slash < 0 ? norm : norm.slice(slash + 1)
  return base.toLowerCase()
}

export function isDarkmarkMarkerPath(path: string): boolean {
  const norm = path.replace(/\\/g, '/')
  const base = pathBasenameLower(norm)
  if (base === DARKMARK_PROJECT_FILENAME) return true
  if (base === DARKMARK_MARKER_FILENAME) return true
  if (norm.endsWith(DARKMARK_DOTDIR_PROJECT_SUFFIX)) return true
  return false
}

/** @deprecated Use isDarkmarkMarkerPath */
export function isDarkmarkProjectMarkerPath(path: string): boolean {
  return isDarkmarkMarkerPath(path)
}

export function darkmarkRootFromMarkerPath(path: string): string {
  const norm = path.replace(/\\/g, '/')
  if (norm.endsWith(DARKMARK_DOTDIR_PROJECT_SUFFIX)) {
    return norm.slice(0, -DARKMARK_DOTDIR_PROJECT_SUFFIX.length)
  }
  const slash = norm.lastIndexOf('/')
  return slash < 0 ? '' : norm.slice(0, slash)
}

export function darkmarkRootFromProjectPath(path: string): string {
  return darkmarkRootFromMarkerPath(path)
}
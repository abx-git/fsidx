export const DARKMARK_PROJECT_FILENAME = 'darkmark.project.json'

export function isDarkmarkProjectMarkerPath(path: string): boolean {
  const norm = path.replace(/\\/g, '/')
  return norm === DARKMARK_PROJECT_FILENAME || norm.endsWith(`/${DARKMARK_PROJECT_FILENAME}`)
}

export function darkmarkRootFromProjectPath(path: string): string {
  const norm = path.replace(/\\/g, '/')
  const slash = norm.lastIndexOf('/')
  return slash < 0 ? '' : norm.slice(0, slash)
}
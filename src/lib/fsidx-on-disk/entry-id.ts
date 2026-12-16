/** Stable id for on-disk / paged entries — path is unique in a workspace. */
export function entryIdForPath(path: string): string {
  return path || 'root'
}

export function parentPathOf(relativePath: string): string {
  const norm = relativePath.replace(/\\/g, '/')
  if (!norm.includes('/')) return ''
  return norm.slice(0, norm.lastIndexOf('/'))
}

export function pathDepth(path: string): number {
  if (!path) return 0
  return path.split('/').filter(Boolean).length
}

export function joinRelative(parent: string, name: string): string {
  return parent ? `${parent}/${name}` : name
}

export function ancestorDirPaths(path: string): string[] {
  if (!path) return ['']
  const parts = path.split('/').filter(Boolean)
  const out = ['']
  let built = ''
  for (const part of parts) {
    built = built ? `${built}/${part}` : part
    out.push(built)
  }
  return out
}

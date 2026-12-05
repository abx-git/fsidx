import type { IndexNode } from '../types'

/** Scope-Ordner für die Dateiliste: bei Dateien der Elternordner, sonst der Knotenpfad. */
export function scopePathForTreeSelection(node: Pick<IndexNode, 'kind' | 'path'>): string {
  if (node.kind === 'directory') return node.path
  const slash = node.path.lastIndexOf('/')
  return slash === -1 ? '' : node.path.slice(0, slash)
}
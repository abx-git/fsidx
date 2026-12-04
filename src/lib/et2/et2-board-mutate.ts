import type { Et2BoardSnapshotV1, Et2TaskNodeJson } from '../../types/et2-legacy'

function mapNodes(
  nodes: Et2TaskNodeJson[],
  nodeId: string,
  title: string,
): Et2TaskNodeJson[] | null {
  let changed = false
  const out = nodes.map((n) => {
    if (n.id === nodeId) {
      changed = true
      return { ...n, title }
    }
    if (n.children?.length) {
      const mapped = mapNodes(n.children, nodeId, title)
      if (mapped) {
        changed = true
        return { ...n, children: mapped }
      }
    }
    return n
  })
  return changed ? out : null
}

export function updateEt2BoardNodeTitle(
  snapshot: Et2BoardSnapshotV1,
  nodeId: string,
  title: string,
): Et2BoardSnapshotV1 | null {
  const roots = mapNodes(snapshot.roots ?? [], nodeId, title)
  if (!roots) return null
  return { ...snapshot, roots }
}
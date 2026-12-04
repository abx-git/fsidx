import { isEt2BoardSnapshot, type Et2BoardSnapshotV1 } from '../../types/et2-legacy'

export function Et2BoardRootsPreview({ json }: { json: string }) {
  let snapshot: Et2BoardSnapshotV1 | null = null
  try {
    const parsed = JSON.parse(json) as unknown
    if (isEt2BoardSnapshot(parsed)) snapshot = parsed
  } catch {
    snapshot = null
  }

  if (!snapshot) {
    return <p className="text-sm text-zinc-500">Board-JSON konnte nicht gelesen werden.</p>
  }

  const roots = snapshot.roots ?? []
  const relCount = snapshot.relations?.length ?? 0

  return (
    <div className="space-y-3 p-3 text-sm">
      <p className="text-xs text-zinc-500">
        Format <span className="font-mono">{snapshot.format}</span> · {roots.length} Wurzel
        {roots.length === 1 ? '' : 'n'}
        {relCount > 0 ? ` · ${relCount} Relationen` : ''}
      </p>
      <ul className="space-y-1">
        {roots.map((r) => (
          <li
            key={r.id}
            className="rounded-md border border-zinc-200 px-2 py-1.5 dark:border-zinc-700"
          >
            <span className="font-medium text-zinc-800 dark:text-zinc-100">{r.title || r.id}</span>
            {r.children?.length ? (
              <span className="ml-2 text-xs text-zinc-500">
                {r.children.length} Unterknoten
              </span>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  )
}
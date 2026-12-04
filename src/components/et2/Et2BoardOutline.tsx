import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ChevronDown,
  ChevronRight,
  FileText,
  Link2,
  StickyNote,
  Square,
} from 'lucide-react'
import {
  isEt2BoardSnapshot,
  type Et2BoardSnapshotV1,
  type Et2TaskNodeJson,
} from '../../types/et2-legacy'
import { updateEt2BoardNodeTitle } from '../../lib/et2/et2-board-mutate'

function kindIcon(kind: Et2TaskNodeJson['kind']) {
  switch (kind) {
    case 'note':
      return <StickyNote className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden />
    case 'symbol':
      return <Square className="h-3.5 w-3.5 shrink-0 text-violet-600" aria-hidden />
    case 'card':
    default:
      return <FileText className="h-3.5 w-3.5 shrink-0 text-sky-600" aria-hidden />
  }
}

function Et2OutlineNode({
  node,
  depth,
  expanded,
  onToggle,
  readOnly,
  onTitleCommit,
}: {
  node: Et2TaskNodeJson
  depth: number
  expanded: Set<string>
  onToggle: (id: string) => void
  readOnly: boolean
  onTitleCommit: (nodeId: string, title: string) => void
}) {
  const children = node.children ?? []
  const hasChildren = children.length > 0
  const isOpen = expanded.has(node.id)
  const [editing, setEditing] = useState(false)
  const [draftTitle, setDraftTitle] = useState(node.title)

  const commitTitle = useCallback(() => {
    setEditing(false)
    const t = draftTitle.trim() || node.title
    if (t !== node.title) onTitleCommit(node.id, t)
  }, [draftTitle, node.id, node.title, onTitleCommit])

  return (
    <li className="list-none">
      <div
        className="group flex min-w-0 items-start gap-1 rounded-md py-0.5 pr-1 hover:bg-zinc-100/80 dark:hover:bg-zinc-800/50"
        style={{ paddingLeft: `${depth * 14 + 4}px` }}
      >
        <button
          type="button"
          className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded text-zinc-500 hover:bg-zinc-200/80 dark:hover:bg-zinc-700"
          aria-label={hasChildren ? (isOpen ? 'Einklappen' : 'Aufklappen') : 'Keine Unterknoten'}
          disabled={!hasChildren}
          onClick={() => hasChildren && onToggle(node.id)}
        >
          {hasChildren ? (
            isOpen ? (
              <ChevronDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5" />
            )
          ) : (
            <span className="inline-block w-3.5" />
          )}
        </button>
        {kindIcon(node.kind)}
        <div className="min-w-0 flex-1">
          {editing && !readOnly ? (
            <input
              className="w-full rounded border border-sky-300 bg-white px-1.5 py-0.5 text-sm font-medium outline-none ring-2 ring-sky-200/60 dark:border-sky-700 dark:bg-zinc-900"
              value={draftTitle}
              autoFocus
              onChange={(e) => setDraftTitle(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitTitle()
                if (e.key === 'Escape') {
                  setDraftTitle(node.title)
                  setEditing(false)
                }
              }}
            />
          ) : (
            <button
              type="button"
              className="block w-full truncate text-left text-sm font-medium text-zinc-900 dark:text-zinc-100"
              title={node.title || node.id}
              onDoubleClick={() => {
                if (!readOnly) {
                  setDraftTitle(node.title)
                  setEditing(true)
                }
              }}
            >
              {node.title?.trim() || <span className="text-zinc-400">(ohne Titel)</span>}
            </button>
          )}
          {(node.tags?.length || node.dueDate || node.link) && (
            <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[10px] text-zinc-500">
              {node.tags?.map((tag) => (
                <span
                  key={tag}
                  className="rounded bg-zinc-200/80 px-1 py-px dark:bg-zinc-700"
                >
                  {tag}
                </span>
              ))}
              {node.dueDate ? <span>Fällig: {node.dueDate}</span> : null}
              {node.link ? (
                <span className="inline-flex items-center gap-0.5">
                  <Link2 className="h-2.5 w-2.5" />
                  Link
                </span>
              ) : null}
            </div>
          )}
        </div>
      </div>
      {hasChildren && isOpen && (
        <ul className="space-y-0">
          {children.map((child) => (
            <Et2OutlineNode
              key={child.id}
              node={child}
              depth={depth + 1}
              expanded={expanded}
              onToggle={onToggle}
              readOnly={readOnly}
              onTitleCommit={onTitleCommit}
            />
          ))}
        </ul>
      )}
    </li>
  )
}

export function Et2BoardOutline({
  json,
  readOnly = true,
  onJsonChange,
}: {
  json: string
  readOnly?: boolean
  onJsonChange?: (json: string) => void
}) {
  const snapshot = useMemo((): Et2BoardSnapshotV1 | null => {
    try {
      const parsed = JSON.parse(json) as unknown
      if (isEt2BoardSnapshot(parsed)) return parsed
    } catch {
      /* ignore */
    }
    return null
  }, [json])

  const [expanded, setExpanded] = useState<Set<string>>(() => new Set())

  const toggle = useCallback((id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  const onTitleCommit = useCallback(
    (nodeId: string, title: string) => {
      if (!snapshot || readOnly || !onJsonChange) return
      const next = updateEt2BoardNodeTitle(snapshot, nodeId, title)
      if (next) onJsonChange(JSON.stringify(next, null, 2))
    },
    [snapshot, readOnly, onJsonChange],
  )

  useEffect(() => {
    if (!snapshot) return
    setExpanded((prev) => {
      if (prev.size > 0) return prev
      const next = new Set<string>()
      for (const r of snapshot.roots ?? []) {
        if (r.children?.length) next.add(r.id)
      }
      return next
    })
  }, [snapshot])

  if (!snapshot) {
    return <p className="text-sm text-zinc-500">Board-JSON konnte nicht gelesen werden.</p>
  }

  const roots = snapshot.roots ?? []
  const relCount = snapshot.relations?.length ?? 0

  return (
    <div className="flex min-h-0 flex-1 flex-col text-sm">
      <p className="shrink-0 border-b border-zinc-200 px-3 py-2 text-xs text-zinc-500 dark:border-zinc-800">
        Format <span className="font-mono">{snapshot.format}</span> · {roots.length} Wurzel
        {roots.length === 1 ? '' : 'n'}
        {relCount > 0 ? ` · ${relCount} Relationen` : ''}
        {!readOnly ? (
          <span className="ml-2 text-zinc-400">· Doppelklick auf Titel zum Bearbeiten</span>
        ) : null}
      </p>
      <ul className="min-h-0 flex-1 space-y-0 overflow-auto p-2">
        {roots.length === 0 ? (
          <li className="list-none px-2 py-4 text-center text-zinc-500">Leeres Board</li>
        ) : (
          roots.map((r) => (
            <Et2OutlineNode
              key={r.id}
              node={r}
              depth={0}
              expanded={expanded}
              onToggle={toggle}
              readOnly={readOnly}
              onTitleCommit={onTitleCommit}
            />
          ))
        )}
      </ul>
    </div>
  )
}
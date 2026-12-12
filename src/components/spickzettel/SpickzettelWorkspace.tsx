import { Menu } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { CatalogDocument, ProcedureList } from '../../lib/spickzettel/catalog'
import { isList } from '../../lib/spickzettel/catalog'
import {
  addChild,
  createFolder,
  createList,
  findNode,
  firstListId,
  listPathById,
  nodePathById,
  removeNode,
  updateNode,
  type NodePath,
} from '../../lib/spickzettel/tree'
import { SpickzettelCatalogTree } from './SpickzettelCatalogTree'
import { SpickzettelListEditor } from './SpickzettelListEditor'
import { SpickzettelNameDialog } from './SpickzettelNameDialog'

type NameAction =
  | { kind: 'folder'; path: NodePath }
  | { kind: 'list'; path: NodePath }
  | { kind: 'rename'; nodeId: string; current: string }

type Props = {
  doc: CatalogDocument
  onChange: (doc: CatalogDocument) => void
}

export function SpickzettelWorkspace({ doc, onChange }: Props) {
  const [selectedListId, setSelectedListId] = useState<string | null>(() => firstListId(doc.root))
  const [nameAction, setNameAction] = useState<NameAction | null>(null)
  const [deleteNode, setDeleteNode] = useState<{ id: string; name: string } | null>(null)
  const [mobileTree, setMobileTree] = useState(false)

  useEffect(() => {
    if (!selectedListId || !listPathById(doc.root, selectedListId)) {
      setSelectedListId(firstListId(doc.root))
    }
  }, [doc, selectedListId])

  const selectedList: ProcedureList | null = useMemo(() => {
    if (!selectedListId) return null
    const path = listPathById(doc.root, selectedListId)
    if (!path) return null
    const node = findNode(doc.root, path)
    return node && isList(node) ? node : null
  }, [doc, selectedListId])

  const confirmName = (name: string) => {
    if (!nameAction) return
    if (nameAction.kind === 'folder') {
      onChange(addChild(doc, nameAction.path, createFolder(name)))
    } else if (nameAction.kind === 'list') {
      const list = createList(name)
      onChange(addChild(doc, nameAction.path, list))
      setSelectedListId(list.id)
    } else {
      const path = nodePathById(doc.root, nameAction.nodeId)
      if (path) {
        onChange(updateNode(doc, path, (node) => ({ ...node, name }) as typeof node))
      }
    }
    setNameAction(null)
  }

  const confirmDelete = () => {
    if (!deleteNode) return
    const next = removeNode(doc, deleteNode.id)
    onChange(next)
    if (selectedListId === deleteNode.id) {
      setSelectedListId(firstListId(next.root))
    }
    setDeleteNode(null)
  }

  const onListChange = (list: ProcedureList) => {
    const path = listPathById(doc.root, list.id)
    if (!path) return
    onChange(updateNode(doc, path, () => list))
  }

  const tree = (
    <SpickzettelCatalogTree
      root={doc.root}
      selectedListId={selectedListId}
      onSelectList={(id) => {
        setSelectedListId(id)
        setMobileTree(false)
      }}
      onAddFolder={(path) => setNameAction({ kind: 'folder', path })}
      onAddList={(path) => setNameAction({ kind: 'list', path })}
      onRename={(nodeId, currentName) => setNameAction({ kind: 'rename', nodeId, current: currentName })}
      onDelete={(id, name) => setDeleteNode({ id, name })}
    />
  )

  return (
    <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <div className="flex items-center gap-2 border-b border-zinc-200 px-2 py-1.5 lg:hidden dark:border-zinc-800">
        <button
          type="button"
          className="rounded border border-zinc-300 p-1.5 dark:border-zinc-600"
          onClick={() => setMobileTree(true)}
        >
          <Menu className="h-4 w-4" />
        </button>
        <span className="text-xs text-zinc-500">Katalog</span>
      </div>
      <aside className="hidden w-56 shrink-0 flex-col border-r border-zinc-200 dark:border-zinc-800 lg:flex">
        <p className="border-b border-zinc-100 px-2 py-1.5 text-[10px] font-medium uppercase tracking-wide text-zinc-500 dark:border-zinc-800">
          Katalog
        </p>
        <div className="min-h-0 flex-1 overflow-y-auto">{tree}</div>
      </aside>
      {mobileTree && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button type="button" className="flex-1 bg-black/40" aria-label="Schließen" onClick={() => setMobileTree(false)} />
          <div className="flex w-64 flex-col bg-white shadow-xl dark:bg-zinc-950">
            <p className="border-b border-zinc-200 px-3 py-2 text-xs font-medium dark:border-zinc-800">Katalog</p>
            <div className="min-h-0 flex-1 overflow-y-auto">{tree}</div>
          </div>
        </div>
      )}
      <main className="min-h-0 min-w-0 flex-1">
        {selectedList ? (
          <SpickzettelListEditor list={selectedList} onChange={onListChange} />
        ) : (
          <p className="p-6 text-center text-sm text-zinc-500">
            Liste im Katalog wählen oder neue Liste anlegen.
          </p>
        )}
      </main>

      <SpickzettelNameDialog
        open={nameAction !== null}
        title={
          nameAction?.kind === 'folder'
            ? 'Neuer Ordner'
            : nameAction?.kind === 'list'
              ? 'Neue Liste'
              : 'Umbenennen'
        }
        label="Name"
        initialValue={nameAction?.kind === 'rename' ? nameAction.current : ''}
        confirmLabel={nameAction?.kind === 'rename' ? 'Speichern' : 'Anlegen'}
        onConfirm={confirmName}
        onClose={() => setNameAction(null)}
      />

      {deleteNode && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4">
          <div className="max-w-sm rounded-xl border border-zinc-200 bg-white p-4 shadow-xl dark:border-zinc-700 dark:bg-zinc-900">
            <p className="text-sm font-semibold">„{deleteNode.name}" löschen?</p>
            <p className="mt-2 text-xs text-zinc-500">Unterlisten und Einträge gehen mit verloren.</p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteNode(null)}
                className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-600"
              >
                Abbrechen
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="rounded-lg bg-red-600 px-3 py-1.5 text-sm text-white"
              >
                Löschen
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
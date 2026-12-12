import {
  ChevronDown,
  ChevronRight,
  FileText,
  Folder,
  FolderPlus,
  ListPlus,
  MoreHorizontal,
  Pencil,
  Trash2,
} from 'lucide-react'
import { useState, type ReactNode } from 'react'
import type { CatalogFolder, CatalogNode, ProcedureList } from '../../lib/spickzettel/catalog'
import { isList } from '../../lib/spickzettel/catalog'
import type { NodePath } from '../../lib/spickzettel/tree'

const rowBtn =
  'inline-flex shrink-0 items-center justify-center rounded-md border border-transparent p-1 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'

type TreeHandlers = {
  selectedListId: string | null
  onSelectList: (listId: string) => void
  onAddFolder: (folderPath: NodePath) => void
  onAddList: (folderPath: NodePath) => void
  onRename: (nodeId: string, currentName: string) => void
  onDelete: (nodeId: string, name: string) => void
}

type Props = TreeHandlers & { root: CatalogFolder }

export function SpickzettelCatalogTree(props: Props) {
  return (
    <nav className="space-y-0.5 p-2 text-sm" aria-label="Spickzettel-Katalog">
      <TreeFolder node={props.root} path={[]} depth={0} isRoot {...props} />
    </nav>
  )
}

type FolderProps = TreeHandlers & {
  node: CatalogFolder
  path: NodePath
  depth: number
  isRoot?: boolean
}

function TreeFolder({
  node,
  path,
  depth,
  isRoot,
  selectedListId,
  onSelectList,
  onAddFolder,
  onAddList,
  onRename,
  onDelete,
}: FolderProps) {
  const [open, setOpen] = useState(true)

  if (isRoot) {
    return (
      <ul className="space-y-0.5">
        {node.children.map((child) => (
          <TreeNode
            key={child.id}
            node={child}
            path={[...path, child.id]}
            depth={0}
            selectedListId={selectedListId}
            onSelectList={onSelectList}
            onAddFolder={onAddFolder}
            onAddList={onAddList}
            onRename={onRename}
            onDelete={onDelete}
          />
        ))}
        <li className="flex gap-1 pt-2">
          <button type="button" className={`${rowBtn} flex-1 gap-1 text-xs`} onClick={() => onAddFolder([])}>
            <FolderPlus className="h-3.5 w-3.5" />
            Ordner
          </button>
          <button type="button" className={`${rowBtn} flex-1 gap-1 text-xs`} onClick={() => onAddList([])}>
            <ListPlus className="h-3.5 w-3.5" />
            Liste
          </button>
        </li>
      </ul>
    )
  }

  return (
    <li>
      <div
        className="group flex items-center gap-1 rounded-md pr-1 hover:bg-zinc-100 dark:hover:bg-zinc-800/80"
        style={{ paddingLeft: depth * 10 + 4 }}
      >
        <button type="button" className={rowBtn} onClick={() => setOpen((v) => !v)} aria-expanded={open}>
          {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </button>
        <Folder className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
        <span className="min-w-0 flex-1 truncate py-1 font-medium">{node.name}</span>
        <NodeMenu
          nodeId={node.id}
          name={node.name}
          onRename={onRename}
          onDelete={onDelete}
          onAddFolder={() => onAddFolder(path)}
          onAddList={() => onAddList(path)}
        />
      </div>
      {open && (
        <ul className="mt-0.5 space-y-0.5">
          {node.children.map((child) => (
            <TreeNode
              key={child.id}
              node={child}
              path={[...path, child.id]}
              depth={depth + 1}
              selectedListId={selectedListId}
              onSelectList={onSelectList}
              onAddFolder={onAddFolder}
              onAddList={onAddList}
              onRename={onRename}
              onDelete={onDelete}
            />
          ))}
        </ul>
      )}
    </li>
  )
}

function TreeNode(
  props: TreeHandlers & { node: CatalogNode; path: NodePath; depth: number },
) {
  if (isList(props.node)) {
    return <TreeListItem {...props} node={props.node} />
  }
  return <TreeFolder {...props} node={props.node} />
}

function TreeListItem({
  node,
  depth,
  selectedListId,
  onSelectList,
  onRename,
  onDelete,
}: TreeHandlers & { node: ProcedureList; depth: number }) {
  const selected = selectedListId === node.id
  return (
    <li>
      <div
        className={`group flex items-center gap-2 rounded-md py-1 pr-1 ${
          selected
            ? 'bg-blue-50 text-blue-900 dark:bg-blue-950/50 dark:text-blue-100'
            : 'hover:bg-zinc-100 dark:hover:bg-zinc-800/80'
        }`}
        style={{ paddingLeft: depth * 10 + 28 }}
      >
        <button
          type="button"
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
          onClick={() => onSelectList(node.id)}
        >
          <FileText className="h-4 w-4 shrink-0" />
          <span className="truncate font-medium">{node.name}</span>
        </button>
        <NodeMenu nodeId={node.id} name={node.name} onRename={onRename} onDelete={onDelete} />
      </div>
    </li>
  )
}

function NodeMenu({
  nodeId,
  name,
  onRename,
  onDelete,
  onAddFolder,
  onAddList,
}: {
  nodeId: string
  name: string
  onRename: (id: string, n: string) => void
  onDelete: (id: string, n: string) => void
  onAddFolder?: () => void
  onAddList?: () => void
}) {
  const [open, setOpen] = useState(false)
  return (
    <div className="relative">
      <button
        type="button"
        className={`${rowBtn} opacity-0 group-hover:opacity-100 ${open ? 'opacity-100' : ''}`}
        onClick={() => setOpen((v) => !v)}
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>
      {open && (
        <>
          <button type="button" className="fixed inset-0 z-10" aria-label="Menü schließen" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-20 min-w-36 rounded-lg border border-zinc-200 bg-white py-1 text-xs shadow-lg dark:border-zinc-700 dark:bg-zinc-900">
            {onAddFolder && (
              <MenuItem
                icon={<FolderPlus className="h-3.5 w-3.5" />}
                label="Unterordner"
                onClick={() => {
                  onAddFolder()
                  setOpen(false)
                }}
              />
            )}
            {onAddList && (
              <MenuItem
                icon={<ListPlus className="h-3.5 w-3.5" />}
                label="Neue Liste"
                onClick={() => {
                  onAddList()
                  setOpen(false)
                }}
              />
            )}
            <MenuItem
              icon={<Pencil className="h-3.5 w-3.5" />}
              label="Umbenennen"
              onClick={() => {
                onRename(nodeId, name)
                setOpen(false)
              }}
            />
            {nodeId !== 'root' && (
              <MenuItem
                icon={<Trash2 className="h-3.5 w-3.5 text-red-600" />}
                label="Löschen"
                danger
                onClick={() => {
                  onDelete(nodeId, name)
                  setOpen(false)
                }}
              />
            )}
          </div>
        </>
      )}
    </div>
  )
}

function MenuItem({
  icon,
  label,
  onClick,
  danger,
}: {
  icon: ReactNode
  label: string
  onClick: () => void
  danger?: boolean
}) {
  return (
    <button
      type="button"
      className={`flex w-full items-center gap-2 px-3 py-1.5 text-left hover:bg-zinc-100 dark:hover:bg-zinc-800 ${
        danger ? 'text-red-700 dark:text-red-300' : ''
      }`}
      onClick={onClick}
    >
      {icon}
      {label}
    </button>
  )
}
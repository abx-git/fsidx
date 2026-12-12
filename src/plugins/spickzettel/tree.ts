import type { CatalogDocument, CatalogFolder, CatalogNode, ProcedureList } from './catalog'
import { isFolder, isList } from './catalog'
import { newSpickzettelId } from './id'

export type NodePath = string[]

export function findNode(root: CatalogFolder, path: NodePath): CatalogNode | null {
  if (path.length === 0) return root
  const [head, ...rest] = path
  const child = root.children.find((c) => c.id === head)
  if (!child) return null
  if (rest.length === 0) return child
  if (!isFolder(child)) return null
  return findNode(child, rest)
}

export function updateNode(
  doc: CatalogDocument,
  path: NodePath,
  updater: (node: CatalogNode) => CatalogNode,
): CatalogDocument {
  const next = structuredClone(doc)

  function walk(folder: CatalogFolder, remaining: NodePath): void {
    if (remaining.length === 0) {
      Object.assign(folder, updater(folder))
      return
    }
    const [head, ...rest] = remaining
    const i = folder.children.findIndex((c) => c.id === head)
    if (i < 0) return
    if (rest.length === 0) {
      folder.children[i] = updater(folder.children[i]!)
      return
    }
    const child = folder.children[i]
    if (child && isFolder(child)) walk(child, rest)
  }

  walk(next.root, path)
  next.updatedAt = new Date().toISOString()
  return next
}

export function addChild(
  doc: CatalogDocument,
  folderPath: NodePath,
  node: CatalogNode,
): CatalogDocument {
  return updateNode(doc, folderPath, (parent) => {
    if (!isFolder(parent)) return parent
    return { ...parent, children: [...parent.children, node] }
  })
}

export function removeNode(doc: CatalogDocument, nodeId: string): CatalogDocument {
  const next = structuredClone(doc)

  function strip(folder: CatalogFolder): void {
    folder.children = folder.children.filter((c) => {
      if (c.id === nodeId) return false
      if (isFolder(c)) strip(c)
      return true
    })
  }

  strip(next.root)
  next.updatedAt = new Date().toISOString()
  return next
}

export function createFolder(name: string): CatalogFolder {
  return { id: newSpickzettelId('folder'), type: 'folder', name, children: [] }
}

export function createList(name: string): ProcedureList {
  return {
    id: newSpickzettelId('list'),
    type: 'list',
    name,
    description: '',
    entries: [],
  }
}

export function firstListId(folder: CatalogFolder): string | null {
  for (const child of folder.children) {
    if (isList(child)) return child.id
    if (isFolder(child)) {
      const inner = firstListId(child)
      if (inner) return inner
    }
  }
  return null
}

export function nodePathById(
  folder: CatalogFolder,
  nodeId: string,
  acc: NodePath = [],
): NodePath | null {
  for (const child of folder.children) {
    if (child.id === nodeId) return [...acc, child.id]
    if (isFolder(child)) {
      const found = nodePathById(child, nodeId, [...acc, child.id])
      if (found) return found
    }
  }
  return null
}

export function listPathById(
  folder: CatalogFolder,
  listId: string,
  acc: NodePath = [],
): NodePath | null {
  for (const child of folder.children) {
    if (isList(child) && child.id === listId) return [...acc, child.id]
    if (isFolder(child)) {
      const found = listPathById(child, listId, [...acc, child.id])
      if (found) return found
    }
  }
  return null
}
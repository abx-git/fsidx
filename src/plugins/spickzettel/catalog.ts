export const SPICKZETTEL_SCHEMA_VERSION = 1

export type CatalogEntry = {
  id: string
  title: string
  text: string
  comment: string
}

export type ProcedureList = {
  id: string
  type: 'list'
  name: string
  description: string
  entries: CatalogEntry[]
}

export type CatalogFolder = {
  id: string
  type: 'folder'
  name: string
  children: CatalogNode[]
}

export type CatalogNode = CatalogFolder | ProcedureList

export type CatalogDocument = {
  schemaVersion: number
  title: string
  updatedAt: string
  root: CatalogFolder
}

export function isFolder(node: CatalogNode): node is CatalogFolder {
  return node.type === 'folder'
}

export function isList(node: CatalogNode): node is ProcedureList {
  return node.type === 'list'
}
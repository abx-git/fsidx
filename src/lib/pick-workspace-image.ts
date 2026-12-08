import type { FileSourceStore } from './file-sources'
import {
  docDirectory,
  filterIndexedImagePaths,
  relativeImageRefFromDoc,
} from './markdown-assets'

const IMAGE_ACCEPT: Record<string, string[]> = {
  'image/*': ['.png', '.gif', '.jpeg', '.jpg', '.webp', '.svg', '.bmp', '.ico', '.avif'],
}

export function listWorkspaceImagePaths(
  indexedPaths: string[],
  docPath: string,
  scope: 'folder' | 'workspace' = 'workspace',
): { workspacePath: string; markdownRef: string }[] {
  const images = filterIndexedImagePaths(indexedPaths)
  const docDir = docDirectory(docPath)
  const filtered =
    scope === 'folder' && docDir
      ? images.filter((p) => {
          const dir = docDirectory(p)
          return dir === docDir
        })
      : images

  return filtered
    .map((workspacePath) => ({
      workspacePath,
      markdownRef: relativeImageRefFromDoc(docPath, workspacePath),
    }))
    .sort((a, b) => a.workspacePath.localeCompare(b.workspacePath, undefined, { sensitivity: 'base' }))
}

async function directoryForDoc(
  store: Extract<FileSourceStore, { kind: 'handles' }>,
  docPath: string,
): Promise<FileSystemDirectoryHandle> {
  const dir = docDirectory(docPath)
  if (!dir) return store.root
  let current = store.root
  for (const segment of dir.split('/').filter(Boolean)) {
    current = await current.getDirectoryHandle(segment)
  }
  return current
}

async function workspacePathForHandle(
  store: Extract<FileSourceStore, { kind: 'handles' }>,
  handle: FileSystemFileHandle,
  indexedPaths: string[],
): Promise<string | null> {
  const images = filterIndexedImagePaths(indexedPaths)
  for (const path of images) {
    const parts = path.split('/')
    const fileName = parts.pop()
    if (!fileName || fileName !== handle.name) continue
    try {
      let dir = store.root
      for (const segment of parts) {
        dir = await dir.getDirectoryHandle(segment)
      }
      const candidate = await dir.getFileHandle(fileName)
      if (await candidate.isSameEntry(handle)) return path
    } catch {
      /* try next */
    }
  }
  return null
}

export async function pickNativeWorkspaceImagePath(
  store: FileSourceStore | null,
  docPath: string,
  indexedPaths: string[],
): Promise<string | null> {
  if (!store || store.kind !== 'handles' || typeof window.showOpenFilePicker !== 'function') {
    return null
  }

  let startIn: FileSystemDirectoryHandle
  try {
    startIn = await directoryForDoc(store, docPath)
  } catch {
    startIn = store.root
  }

  let handle: FileSystemFileHandle
  try {
    ;[handle] = await window.showOpenFilePicker({
      multiple: false,
      startIn,
      types: [{ description: 'Bilder', accept: IMAGE_ACCEPT }],
    })
  } catch {
    return null
  }

  let workspacePath = await workspacePathForHandle(store, handle, indexedPaths)
  if (!workspacePath) {
    const docDir = docDirectory(docPath)
    const guess = docDir ? `${docDir}/${handle.name}` : handle.name
    if (indexedPaths.includes(guess)) workspacePath = guess
  }
  if (!workspacePath) return null

  store.handles.set(workspacePath, handle)
  return relativeImageRefFromDoc(docPath, workspacePath)
}
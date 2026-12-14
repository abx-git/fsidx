import {
  deleteFolderBookmarkHandle,
  loadFolderBookmarkHandle,
  saveFolderBookmarkHandle,
} from './workspace-persist'

export type FolderBookmark = {
  id: string
  /** Anzeigename (meist Ordnername auf der Platte). */
  label: string
  folderName: string
  savedAt: string
}

const STORAGE_KEY = 'fsidx.folderBookmarks.v1'
export const MAX_FOLDER_BOOKMARKS = 12

export function readFolderBookmarks(): FolderBookmark[] {
  if (typeof localStorage === 'undefined') return []
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((b): b is FolderBookmark => {
        if (!b || typeof b !== 'object') return false
        const x = b as FolderBookmark
        return (
          typeof x.id === 'string' &&
          typeof x.label === 'string' &&
          typeof x.folderName === 'string' &&
          typeof x.savedAt === 'string'
        )
      })
      .slice(0, MAX_FOLDER_BOOKMARKS)
  } catch {
    return []
  }
}

export function writeFolderBookmarks(bookmarks: FolderBookmark[]): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(bookmarks.slice(0, MAX_FOLDER_BOOKMARKS)))
  } catch {
    /* quota */
  }
}

export function findFolderBookmarkByName(
  bookmarks: FolderBookmark[],
  folderName: string,
): FolderBookmark | undefined {
  return bookmarks.find((b) => b.folderName === folderName)
}

export async function persistFolderBookmark(
  handle: FileSystemDirectoryHandle,
  label?: string,
): Promise<FolderBookmark> {
  const folderName = handle.name
  const existing = findFolderBookmarkByName(readFolderBookmarks(), folderName)
  const entry: FolderBookmark = existing
    ? { ...existing, label: label?.trim() || existing.label, savedAt: new Date().toISOString() }
    : {
        id: crypto.randomUUID(),
        label: label?.trim() || folderName,
        folderName,
        savedAt: new Date().toISOString(),
      }
  const without = readFolderBookmarks().filter((b) => b.id !== entry.id && b.folderName !== folderName)
  writeFolderBookmarks([entry, ...without].slice(0, MAX_FOLDER_BOOKMARKS))
  await saveFolderBookmarkHandle(entry.id, handle)
  return entry
}

export async function removeFolderBookmark(id: string): Promise<void> {
  writeFolderBookmarks(readFolderBookmarks().filter((b) => b.id !== id))
  await deleteFolderBookmarkHandle(id)
}

export async function loadFolderBookmarkDirectory(
  bookmark: FolderBookmark,
): Promise<FileSystemDirectoryHandle | null> {
  return loadFolderBookmarkHandle(bookmark.id)
}
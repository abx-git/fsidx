import { useCallback, useEffect, useState } from 'react'
import {
  loadFolderBookmarkDirectory,
  persistFolderBookmark,
  readFolderBookmarks,
  removeFolderBookmark,
  type FolderBookmark,
  writeFolderBookmarks,
} from '../lib/folder-bookmarks'

export function useFolderBookmarks() {
  const [folderBookmarks, setFolderBookmarks] = useState<FolderBookmark[]>(() =>
    readFolderBookmarks(),
  )

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'fsidx.folderBookmarks.v1') setFolderBookmarks(readFolderBookmarks())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const refresh = useCallback(() => {
    setFolderBookmarks(readFolderBookmarks())
  }, [])

  const addFolderBookmark = useCallback(
    async (handle: FileSystemDirectoryHandle, label?: string) => {
      const entry = await persistFolderBookmark(handle, label)
      setFolderBookmarks(readFolderBookmarks())
      return entry
    },
    [],
  )

  const removeFolderBookmarkById = useCallback(async (id: string) => {
    await removeFolderBookmark(id)
    setFolderBookmarks(readFolderBookmarks())
  }, [])

  const resolveFolderBookmarkHandle = useCallback(async (bookmark: FolderBookmark) => {
    const handle = await loadFolderBookmarkDirectory(bookmark)
    if (!handle) {
      await removeFolderBookmark(bookmark.id)
      setFolderBookmarks(readFolderBookmarks())
    }
    return handle
  }, [])

  const reorderForDisplay = useCallback((next: FolderBookmark[]) => {
    writeFolderBookmarks(next)
    setFolderBookmarks(readFolderBookmarks())
  }, [])

  return {
    folderBookmarks,
    refresh,
    addFolderBookmark,
    removeFolderBookmarkById,
    resolveFolderBookmarkHandle,
    reorderForDisplay,
  }
}
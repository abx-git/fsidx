import { describe, expect, it } from 'vitest'
import {
  findFolderBookmarkByName,
  readFolderBookmarks,
  writeFolderBookmarks,
  type FolderBookmark,
} from './folder-bookmarks'

describe('folder-bookmarks', () => {
  it('findFolderBookmarkByName', () => {
    const list: FolderBookmark[] = [
      { id: 'a', label: 'Projekt', folderName: 'Projekt', savedAt: '2026-01-01' },
    ]
    expect(findFolderBookmarkByName(list, 'Projekt')?.id).toBe('a')
    expect(findFolderBookmarkByName(list, 'Other')).toBeUndefined()
  })

  it('read/write roundtrip', () => {
    const prev = readFolderBookmarks()
    writeFolderBookmarks([
      { id: '1', label: 'A', folderName: 'A', savedAt: '2026-01-01' },
    ])
    expect(readFolderBookmarks()).toHaveLength(1)
    writeFolderBookmarks(prev)
  })
})
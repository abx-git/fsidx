import { FolderBookmarksStrip } from './FolderBookmarksStrip'
import { BookmarksStrip } from './BookmarksStrip'
import type { FolderBookmark } from '../lib/folder-bookmarks'
import type { WorkspaceBookmark } from '../lib/bookmarks'

export interface HeaderBookmarksBarProps {
  supportsFsPicker: boolean
  workspaceName?: string | null
  folderBookmarks: FolderBookmark[]
  activeFolderName?: string | null
  currentWorkspaceBookmarked?: boolean
  canToggleWorkspaceBookmark?: boolean
  onToggleWorkspaceBookmark?: () => void
  onOpenFolderBookmark?: (bookmark: FolderBookmark) => void
  onRemoveFolderBookmark?: (id: string) => void
  pathBookmarks?: WorkspaceBookmark[]
  scopePath?: string
  selectedEntryPath?: string | null
  scopeBookmarked?: boolean
  onToggleScopeBookmark?: () => void
  onBookmarkActivate?: (bookmark: WorkspaceBookmark) => void
  onBookmarkRemove?: (id: string) => void
}

export function HeaderBookmarksBar({
  supportsFsPicker,
  workspaceName = null,
  folderBookmarks,
  activeFolderName = null,
  currentWorkspaceBookmarked = false,
  canToggleWorkspaceBookmark = false,
  onToggleWorkspaceBookmark,
  onOpenFolderBookmark,
  onRemoveFolderBookmark,
  pathBookmarks = [],
  scopePath = '',
  selectedEntryPath = null,
  scopeBookmarked = false,
  onToggleScopeBookmark,
  onBookmarkActivate,
  onBookmarkRemove,
}: HeaderBookmarksBarProps) {
  const showWorkspaces =
    supportsFsPicker && onOpenFolderBookmark && onRemoveFolderBookmark
  const showPaths =
    Boolean(workspaceName) &&
    onToggleScopeBookmark &&
    onBookmarkActivate &&
    onBookmarkRemove

  const workspaceRow =
    showWorkspaces &&
    (folderBookmarks.length > 0 || canToggleWorkspaceBookmark)
  const pathRow = showPaths

  if (!workspaceRow && !pathRow) return null

  return (
    <div
      className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 border-b border-zinc-200/90 py-1 dark:border-zinc-800"
      aria-label="Lesezeichen"
    >
      {workspaceRow && (
        <FolderBookmarksStrip
          embedded
          bookmarks={folderBookmarks}
          activeFolderName={activeFolderName}
          currentBookmarked={currentWorkspaceBookmarked}
          canToggleCurrent={canToggleWorkspaceBookmark}
          onToggleCurrent={onToggleWorkspaceBookmark}
          onOpen={onOpenFolderBookmark!}
          onRemove={onRemoveFolderBookmark!}
        />
      )}
      {workspaceRow && pathRow && (
        <span
          className="hidden h-4 w-px shrink-0 bg-zinc-300 dark:bg-zinc-600 sm:inline"
          aria-hidden
        />
      )}
      {pathRow && (
        <BookmarksStrip
          embedded
          bookmarks={pathBookmarks}
          scopePath={scopePath}
          selectedPath={selectedEntryPath}
          scopeBookmarked={scopeBookmarked}
          onToggleScopeBookmark={onToggleScopeBookmark}
          onActivate={onBookmarkActivate}
          onRemove={onBookmarkRemove}
        />
      )}
    </div>
  )
}
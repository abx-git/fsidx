import { Bookmark } from 'lucide-react'
import { FolderBookmarksStrip } from './FolderBookmarksStrip'
import { BookmarksStrip } from './BookmarksStrip'
import type { FolderBookmark } from '../lib/folder-bookmarks'
import type { WorkspaceBookmark } from '../lib/bookmarks'

export interface HeaderBookmarksBarProps {
  supportsFsPicker: boolean
  workspaceName?: string | null
  folderBookmarks: FolderBookmark[]
  activeFolderName?: string | null
  canSaveFolderBookmark?: boolean
  onSaveFolderBookmark?: () => void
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
  canSaveFolderBookmark = false,
  onSaveFolderBookmark,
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

  if (!showWorkspaces && !showPaths) return null

  const workspaceSectionVisible = showWorkspaces
  const pathSectionVisible = showPaths
  const workspaceStripVisible =
    folderBookmarks.length > 0 || canSaveFolderBookmark

  return (
    <section
      className="rounded-lg border border-zinc-200 bg-zinc-50/90 px-2.5 py-2 dark:border-zinc-700 dark:bg-zinc-900/40"
      aria-label="Lesezeichen"
    >
      <h2 className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
        <Bookmark className="h-3.5 w-3.5 text-amber-600" aria-hidden />
        Lesezeichen
      </h2>
      <div className="flex flex-col gap-2 lg:flex-row lg:gap-3">
        {workspaceSectionVisible && (
          <div className="min-w-0 flex-1 lg:max-w-[50%]">
            <p className="mb-1 text-[10px] leading-snug text-zinc-600 dark:text-zinc-400">
              <span className="font-semibold text-emerald-800 dark:text-emerald-200">Workspaces</span>
              <span className="text-zinc-500 dark:text-zinc-500"> — gespeicherte Ordner auf deinem Rechner (jeder ist ein eigener Index)</span>
            </p>
            {workspaceStripVisible ? (
              <FolderBookmarksStrip
                embedded
                bookmarks={folderBookmarks}
                activeFolderName={activeFolderName}
                canSaveCurrent={canSaveFolderBookmark}
                onSaveCurrent={onSaveFolderBookmark}
                onOpen={onOpenFolderBookmark!}
                onRemove={onRemoveFolderBookmark!}
              />
            ) : (
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Noch keine gespeicherten Workspaces. Zuerst{' '}
                <span className="font-medium text-zinc-700 dark:text-zinc-300">Ordner öffnen</span>, danach{' '}
                <span className="font-medium text-zinc-700 dark:text-zinc-300">Workspace merken</span>.
              </p>
            )}
          </div>
        )}
        {pathSectionVisible && (
          <div
            className={`min-w-0 flex-1 ${workspaceSectionVisible ? 'border-t border-zinc-200 pt-2 dark:border-zinc-700 lg:border-l lg:border-t-0 lg:pl-3 lg:pt-0' : ''}`}
          >
            <p className="mb-1 text-[10px] leading-snug text-zinc-600 dark:text-zinc-400">
              <span className="font-semibold text-amber-800 dark:text-amber-200">Pfade</span>
              <span className="text-zinc-500 dark:text-zinc-500">
                {' '}
                — Orte innerhalb von{' '}
                <span className="font-medium text-zinc-700 dark:text-zinc-300">„{workspaceName}“</span>
              </span>
            </p>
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
          </div>
        )}
      </div>
    </section>
  )
}
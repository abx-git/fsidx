import { FolderOpen, Star, X } from 'lucide-react'
import type { FolderBookmark } from '../lib/folder-bookmarks'

interface FolderBookmarksStripProps {
  bookmarks: FolderBookmark[]
  activeFolderName?: string | null
  /** Aktuellen Workspace bereits als Lesezeichen gespeichert. */
  currentBookmarked?: boolean
  canToggleCurrent?: boolean
  saving?: boolean
  onToggleCurrent?: () => void
  onOpen: (bookmark: FolderBookmark) => void
  onRemove: (id: string) => void
  compact?: boolean
  embedded?: boolean
}

const starBtn =
  'shrink-0 inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-medium'

export function FolderBookmarksStrip({
  bookmarks,
  activeFolderName = null,
  currentBookmarked = false,
  canToggleCurrent = false,
  saving = false,
  onToggleCurrent,
  onOpen,
  onRemove,
  compact = false,
  embedded = false,
}: FolderBookmarksStripProps) {
  if (bookmarks.length === 0 && !canToggleCurrent) return null

  const shell = embedded
    ? 'flex min-w-0 flex-1 items-center gap-1.5'
    : compact
      ? 'flex items-center gap-2 border-b border-zinc-200 px-2 py-1 dark:border-zinc-700'
      : 'flex items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50/80 px-2.5 py-2 dark:border-zinc-700 dark:bg-zinc-900/50'

  return (
    <div className={shell}>
      {embedded ? (
        <span className="shrink-0" title="Workspaces">
          <FolderOpen
            className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400"
            aria-hidden
          />
        </span>
      ) : (
        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-300">
          <FolderOpen className="h-3.5 w-3.5" aria-hidden />
          Workspaces
        </span>
      )}
      <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto overscroll-x-contain py-0.5">
        {canToggleCurrent && onToggleCurrent && (
          <button
            type="button"
            disabled={saving}
            onClick={onToggleCurrent}
            className={`${starBtn} ${
              currentBookmarked
                ? 'border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950/40'
                : 'border-zinc-300 bg-white text-zinc-600 dark:border-zinc-600 dark:bg-zinc-900'
            }`}
            title={
              currentBookmarked
                ? 'Workspace-Lesezeichen entfernen'
                : 'Aktuellen Workspace merken'
            }
            aria-label="Workspace merken"
          >
            <Star className={`h-3 w-3 ${currentBookmarked ? 'fill-current' : ''}`} />
          </button>
        )}
        {bookmarks.map((b) => {
          const active = activeFolderName != null && b.folderName === activeFolderName
          return (
            <span key={b.id} className="group relative shrink-0">
              <button
                type="button"
                onClick={() => onOpen(b)}
                className={`max-w-[11rem] truncate rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                  active
                    ? 'border-amber-400 bg-amber-50 text-amber-950 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-100'
                    : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200'
                }`}
                title={b.label}
              >
                {b.label}
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onRemove(b.id)
                }}
                className="absolute -right-1 -top-1 hidden h-4 w-4 items-center justify-center rounded-full border border-zinc-300 bg-white text-zinc-500 shadow group-hover:flex dark:border-zinc-600 dark:bg-zinc-800"
                aria-label={`Lesezeichen „${b.label}“ entfernen`}
              >
                <X className="h-2.5 w-2.5" />
              </button>
            </span>
          )
        })}
      </div>
    </div>
  )
}
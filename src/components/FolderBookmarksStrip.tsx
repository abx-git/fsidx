import { FolderOpen, FolderPlus, X } from 'lucide-react'
import type { FolderBookmark } from '../lib/folder-bookmarks'

interface FolderBookmarksStripProps {
  bookmarks: FolderBookmark[]
  activeFolderName?: string | null
  canSaveCurrent?: boolean
  saving?: boolean
  onSaveCurrent?: () => void
  onOpen: (bookmark: FolderBookmark) => void
  onRemove: (id: string) => void
  compact?: boolean
}

export function FolderBookmarksStrip({
  bookmarks,
  activeFolderName = null,
  canSaveCurrent = false,
  saving = false,
  onSaveCurrent,
  onOpen,
  onRemove,
  compact = false,
}: FolderBookmarksStripProps) {
  if (bookmarks.length === 0 && !canSaveCurrent) return null

  return (
    <div
      className={`flex flex-wrap items-center gap-1.5 border-zinc-200 text-xs dark:border-zinc-700 ${
        compact
          ? 'border-b px-2 py-1.5'
          : 'rounded-lg border bg-zinc-50/80 px-2.5 py-2 dark:bg-zinc-900/50'
      }`}
    >
      <span className="inline-flex shrink-0 items-center gap-1 font-medium text-emerald-800 dark:text-emerald-200">
        <FolderOpen className="h-3.5 w-3.5" aria-hidden />
        Ordner
      </span>
      {canSaveCurrent && onSaveCurrent && (
        <button
          type="button"
          disabled={saving}
          onClick={onSaveCurrent}
          className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-white px-2 py-0.5 text-[11px] font-medium text-emerald-900 hover:bg-emerald-50 disabled:opacity-50 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100"
          title="Aktuellen lokalen Workspace-Ordner als Lesezeichen speichern"
        >
          <FolderPlus className="h-3 w-3" aria-hidden />
          Merken
        </button>
      )}
      {bookmarks.map((b) => {
        const active = activeFolderName != null && b.folderName === activeFolderName
        return (
          <span key={b.id} className="inline-flex max-w-[14rem] items-center gap-0.5">
            <button
              type="button"
              onClick={() => onOpen(b)}
              className={`truncate rounded-md border px-2 py-0.5 text-[11px] ${
                active
                  ? 'border-emerald-500 bg-emerald-100 font-medium text-emerald-950 dark:border-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-50'
                  : 'border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-100 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800'
              }`}
              title={`Ordner öffnen: ${b.label}`}
            >
              {b.label}
            </button>
            <button
              type="button"
              onClick={() => onRemove(b.id)}
              className="rounded p-0.5 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
              aria-label={`Lesezeichen ${b.label} entfernen`}
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        )
      })}
    </div>
  )
}
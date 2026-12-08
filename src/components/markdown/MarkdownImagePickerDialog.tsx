import { FolderOpen, ImageIcon, Search, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { FileSourceStore } from '../../lib/file-sources'
import { listWorkspaceImagePaths, pickNativeWorkspaceImagePath } from '../../lib/pick-workspace-image'

type Scope = 'folder' | 'workspace'

type Props = {
  open: boolean
  docPath: string
  indexedPaths: string[]
  fileSources: FileSourceStore | null
  onClose: () => void
  onSelect: (markdownRef: string) => void
}

export function MarkdownImagePickerDialog({
  open,
  docPath,
  indexedPaths,
  fileSources,
  onClose,
  onSelect,
}: Props) {
  const [scope, setScope] = useState<Scope>('folder')
  const [query, setQuery] = useState('')
  const [nativeBusy, setNativeBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setScope('folder')
    setQuery('')
    setNativeBusy(false)
  }, [open])

  const entries = useMemo(() => {
    const list = listWorkspaceImagePaths(indexedPaths, docPath, scope)
    const q = query.trim().toLowerCase()
    if (!q) return list
    return list.filter(
      (e) =>
        e.workspacePath.toLowerCase().includes(q) ||
        e.markdownRef.toLowerCase().includes(q),
    )
  }, [docPath, indexedPaths, query, scope])

  const canNativePick =
    fileSources?.kind === 'handles' && typeof window.showOpenFilePicker === 'function'

  if (!open) return null

  const choose = (markdownRef: string) => {
    onSelect(markdownRef)
    onClose()
  }

  const openNative = async () => {
    setNativeBusy(true)
    try {
      const ref = await pickNativeWorkspaceImagePath(fileSources, docPath, indexedPaths)
      if (ref) choose(ref)
    } finally {
      setNativeBusy(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal
      aria-labelledby="md-image-picker-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="flex max-h-[min(85vh,640px)] w-full max-w-lg flex-col rounded-xl border border-zinc-200 bg-white shadow-xl dark:border-zinc-700 dark:bg-zinc-900">
        <form
          className="flex items-center gap-2 border-b border-zinc-200 px-3 py-2 dark:border-zinc-700"
          onSubmit={(e) => e.preventDefault()}
        >
          <Search className="h-4 w-4 shrink-0 text-zinc-400" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Bild suchen…"
            className="min-w-0 flex-1 bg-transparent text-sm outline-none dark:text-zinc-100"
            autoFocus
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            aria-label="Schließen"
          >
            <X className="h-4 w-4" />
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2 border-b border-zinc-200 px-3 py-2 text-xs dark:border-zinc-700">
          <span className="text-zinc-500">Anzeigen:</span>
          <button
            type="button"
            onClick={() => setScope('folder')}
            className={`rounded-md px-2 py-1 font-medium ${
              scope === 'folder'
                ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800'
            }`}
          >
            Dieser Ordner
          </button>
          <button
            type="button"
            onClick={() => setScope('workspace')}
            className={`rounded-md px-2 py-1 font-medium ${
              scope === 'workspace'
                ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800'
            }`}
          >
            Gesamter Index
          </button>
          {canNativePick && (
            <button
              type="button"
              disabled={nativeBusy}
              onClick={() => void openNative()}
              className="ml-auto inline-flex items-center gap-1 rounded-md border border-zinc-300 px-2 py-1 font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-600 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <FolderOpen className="h-3.5 w-3.5" />
              System-Dialog…
            </button>
          )}
        </div>

        <p id="md-image-picker-title" className="sr-only">
          Bild aus Workspace wählen
        </p>

        <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-2">
          {entries.length === 0 ? (
            <li className="px-2 py-6 text-center text-sm text-zinc-500">
              {scope === 'folder'
                ? 'Keine Bilder in diesem Ordner im Index. „Gesamter Index“ oder System-Dialog nutzen.'
                : 'Keine Bilddateien im Index.'}
            </li>
          ) : (
            entries.map((entry) => (
              <li key={entry.workspacePath}>
                <button
                  type="button"
                  onClick={() => choose(entry.markdownRef)}
                  className="flex w-full items-start gap-2 rounded-lg px-2 py-2 text-left hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <ImageIcon className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" aria-hidden />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                      {entry.workspacePath.split('/').pop()}
                    </span>
                    <span className="block truncate font-mono text-[11px] text-sky-800 dark:text-sky-200">
                      {entry.markdownRef}
                    </span>
                    <span className="block truncate text-[10px] text-zinc-500" title={entry.workspacePath}>
                      {entry.workspacePath}
                    </span>
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>

        <p className="border-t border-zinc-200 px-3 py-2 text-[11px] leading-snug text-zinc-500 dark:border-zinc-700">
          Eingefügt wird der <span className="font-medium">relative Markdown-Pfad</span> zur aktuellen
          .md-Datei (wie bei manuellen Links).
        </p>
      </div>
    </div>
  )
}
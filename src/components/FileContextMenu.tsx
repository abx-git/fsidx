import {
  ClipboardPaste,
  Copy,
  ExternalLink,
  Eye,
  GitBranch,
  FileJson,
  FileSpreadsheet,
  FileType,
  FileText,
  FolderOpen,
  FolderPlus,
  ListTodo,
  Pencil,
  Star,
  Trash2,
  type LucideIcon,
} from 'lucide-react'
import { isTskJsonPath } from '../lib/et2/tsk-paths'
import { useEffect, useMemo, useRef } from 'react'
import { useClampedMenuPosition } from '../hooks/useClampedMenuPosition'
import {
  viewerOptionsForFile,
  type FileViewerKind,
} from '../lib/file-viewers'
import { copyTextToClipboard } from '../lib/clipboard'
import { DIRECTORY_README_NAME } from '../lib/directory-readme'
import { indexedEntryFullPath } from '../lib/indexed-path'

export interface ContextMenuTarget {
  id: string
  path: string
  name: string
  kind: 'file' | 'directory'
  extension?: string
  x: number
  y: number
}

const VIEWER_ICONS: Partial<Record<FileViewerKind, LucideIcon>> = {
  markdown: Eye,
  html: Eye,
  diagram: Eye,
  image: Eye,
  text: Eye,
  json: Eye,
  pdf: Eye,
  audio: Eye,
  video: Eye,
  spreadsheet: FileSpreadsheet,
  opendocument: FileType,
  binary: Eye,
  link: Eye,
  spickzettel: Eye,
  'e2-board': Eye,
  'et2-board': Eye,
  'r-base': Eye,
}

interface FileContextMenuProps {
  target: ContextMenuTarget | null
  workspaceRootName: string
  onClose: () => void
  hasSidecar: boolean
  canWrite: boolean
  onCreateOrEditMetadata: () => void
  onOpenViewer: (kind: FileViewerKind) => void
  hasDirectoryReadme: boolean
  onDirectoryReadme: () => void
  onEt2NewTask?: () => void
  onNewSubfolder?: () => void
  onNewMarkdown?: () => void
  onNewCsvFile?: () => void
  onPasteFromClipboard?: () => void
  onDelete?: () => void
  onRename?: () => void
  onOpenInScope?: () => void
  onAggregateTasks?: () => void
  onOpenE2Editor?: () => void
  onOpenEt2Editor?: () => void
  onEditFolderDescription?: () => void
  bookmarked?: boolean
  onToggleBookmark?: () => void
  canGitDiff?: boolean
  onGitDiff?: () => void
}

export function FileContextMenu({
  target,
  workspaceRootName,
  onClose,
  hasSidecar,
  canWrite,
  onCreateOrEditMetadata,
  onOpenViewer,
  hasDirectoryReadme,
  onDirectoryReadme,
  onEt2NewTask,
  onNewSubfolder,
  onNewMarkdown,
  onNewCsvFile,
  onPasteFromClipboard,
  onDelete,
  onRename,
  onOpenInScope,
  onAggregateTasks,
  onOpenE2Editor,
  onOpenEt2Editor,
  onEditFolderDescription,
  bookmarked = false,
  onToggleBookmark,
  canGitDiff = false,
  onGitDiff,
}: FileContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!target) return
    const onPointer = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('mousedown', onPointer)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousedown', onPointer)
      window.removeEventListener('keydown', onKey)
    }
  }, [target, onClose])

  const anchor = useMemo(
    () => (target ? { x: target.x, y: target.y } : null),
    [target],
  )
  const menuPos = useClampedMenuPosition(ref, anchor, [target?.id, target?.kind])

  if (!target) return null

  const menuStyle = {
    left: menuPos?.left ?? target.x,
    top: menuPos?.top ?? target.y,
  }

  if (target.kind === 'directory') {
    return (
      <div
        ref={ref}
        className="fixed z-50 min-w-[260px] max-w-[min(320px,90vw)] rounded-lg border border-zinc-200 bg-white py-1 text-sm shadow-lg dark:border-zinc-700 dark:bg-zinc-900"
        style={menuStyle}
        role="menu"
      >
        <p className="truncate px-3 py-1.5 text-xs font-medium text-zinc-800 dark:text-zinc-100" title={target.path}>
          {target.name || target.path}
        </p>
        <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wide text-zinc-400">Ordner</p>
        {onToggleBookmark && (
          <button
            type="button"
            role="menuitem"
            className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-zinc-100 dark:hover:bg-zinc-800"
            onClick={() => {
              onToggleBookmark()
              onClose()
            }}
          >
            <Star
              className={`h-4 w-4 shrink-0 ${bookmarked ? 'fill-amber-400 text-amber-500' : 'text-zinc-500'}`}
            />
            <span>{bookmarked ? 'Lesezeichen entfernen' : 'Ordner als Lesezeichen'}</span>
          </button>
        )}
        {onOpenInScope && (
          <button
            type="button"
            role="menuitem"
            className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-zinc-100 dark:hover:bg-zinc-800"
            onClick={() => {
              onOpenInScope()
              onClose()
            }}
          >
            <FolderOpen className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>In Dateiliste öffnen</span>
          </button>
        )}
        {onAggregateTasks && (
          <button
            type="button"
            role="menuitem"
            className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-zinc-100 dark:hover:bg-zinc-800"
            onClick={() => {
              onAggregateTasks()
              onClose()
            }}
          >
            <ListTodo className="h-4 w-4 shrink-0 text-blue-800" />
            <span>Aufgabenübersicht (Unterbaum)</span>
          </button>
        )}
        {onNewSubfolder && (
          <button
            type="button"
            role="menuitem"
            className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-zinc-100 dark:hover:bg-zinc-800"
            onClick={() => {
              onNewSubfolder()
              onClose()
            }}
          >
            <FolderPlus className="h-4 w-4 shrink-0 text-amber-500" />
            <span>Neuer Unterordner</span>
          </button>
        )}
        {onNewMarkdown && (
          <button
            type="button"
            role="menuitem"
            className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-zinc-100 dark:hover:bg-zinc-800"
            onClick={() => {
              onNewMarkdown()
              onClose()
            }}
          >
            <FileText className="h-4 w-4 shrink-0 text-sky-500" />
            <span>Neue Markdown-Datei</span>
          </button>
        )}
        {onNewCsvFile && (
          <button
            type="button"
            role="menuitem"
            className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-zinc-100 dark:hover:bg-zinc-800"
            onClick={() => {
              onNewCsvFile()
              onClose()
            }}
          >
            <FileSpreadsheet className="h-4 w-4 shrink-0 text-emerald-700" />
            <span>Neue CSV-Datei</span>
          </button>
        )}
        {onPasteFromClipboard && (
          <button
            type="button"
            role="menuitem"
            disabled={!canWrite}
            className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-zinc-100 disabled:opacity-40 dark:hover:bg-zinc-800"
            onClick={() => {
              onPasteFromClipboard()
              onClose()
            }}
          >
            <ClipboardPaste className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>Einfügen (Zwischenablage)</span>
          </button>
        )}
        <button
          type="button"
          role="menuitem"
          className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-zinc-100 dark:hover:bg-zinc-800"
          onClick={() => {
            onDirectoryReadme()
            onClose()
          }}
        >
          <FileText className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>
            {hasDirectoryReadme
              ? `${DIRECTORY_README_NAME} bearbeiten`
              : 'Ordnerbeschreibung anlegen'}
          </span>
        </button>
        {onRename && (
          <button
            type="button"
            role="menuitem"
            disabled={!canWrite}
            className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-zinc-100 disabled:opacity-40 dark:hover:bg-zinc-800"
            onClick={() => {
              onRename()
              onClose()
            }}
          >
            <Pencil className="h-4 w-4 shrink-0 text-blue-700" />
            <span>Ordner umbenennen…</span>
          </button>
        )}
        {onEt2NewTask && (
          <button
            type="button"
            role="menuitem"
            className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-zinc-100 dark:hover:bg-zinc-800"
            onClick={() => {
              onEt2NewTask()
              onClose()
            }}
          >
            <ListTodo className="h-4 w-4 shrink-0 text-blue-700" />
            <span>Neue .tsk.json</span>
          </button>
        )}
        {onDelete && (
          <>
            <div className="my-1 border-t border-zinc-100 dark:border-zinc-800" role="separator" />
            <button
              type="button"
              role="menuitem"
              disabled={!canWrite}
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-red-700 hover:bg-red-50 disabled:opacity-40 dark:text-red-300 dark:hover:bg-red-950/40"
              onClick={() => {
                onDelete()
                onClose()
              }}
            >
              <Trash2 className="h-4 w-4 shrink-0" />
              <span>Ordner löschen…</span>
            </button>
          </>
        )}
        {!canWrite && (
          <p className="border-t border-zinc-100 px-3 py-2 text-[11px] text-amber-700 dark:border-zinc-800 dark:text-amber-300">
            Anlegen/Speichern: Ordner mit Chrome/Edge (Schreibzugriff) öffnen.
          </p>
        )}
      </div>
    )
  }

  const isTsk = isTskJsonPath(target.path)
  const viewerOptions = isTsk
    ? []
    : viewerOptionsForFile(target.path, target.extension)
  const fullPath = indexedEntryFullPath(workspaceRootName, target.path)

  const copyFullPath = () => {
    void (async () => {
      try {
        await copyTextToClipboard(fullPath)
      } catch {
        window.prompt('Pfad (manuell kopieren):', fullPath)
      }
      onClose()
    })()
  }

  return (
    <div
      ref={ref}
      className="fixed z-50 min-w-[260px] max-w-[min(320px,90vw)] rounded-lg border border-zinc-200 bg-white py-1 text-sm shadow-lg dark:border-zinc-700 dark:bg-zinc-900"
      style={menuStyle}
      role="menu"
    >
      <p className="truncate px-3 py-1.5 text-xs font-medium text-zinc-800 dark:text-zinc-100" title={fullPath}>
        {target.name}
      </p>
      <button
        type="button"
        role="menuitem"
        className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-zinc-100 dark:hover:bg-zinc-800"
        title={fullPath}
        onClick={copyFullPath}
      >
        <Copy className="h-4 w-4 shrink-0 text-zinc-500" />
        <span className="truncate">Vollständigen Pfad kopieren</span>
      </button>
      {target.kind === 'file' && canGitDiff && onGitDiff && (
        <button
          type="button"
          role="menuitem"
          className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-violet-50 dark:hover:bg-violet-950/30"
          onClick={() => {
            onGitDiff()
            onClose()
          }}
        >
          <GitBranch className="h-4 w-4 shrink-0 text-violet-600" />
          <span>Git-Diff…</span>
        </button>
      )}
      {onToggleBookmark && (
        <button
          type="button"
          role="menuitem"
          className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-zinc-100 dark:hover:bg-zinc-800"
          onClick={onToggleBookmark}
        >
          <Star
            className={`h-4 w-4 shrink-0 ${bookmarked ? 'fill-amber-400 text-amber-500' : 'text-zinc-500'}`}
          />
          <span>{bookmarked ? 'Lesezeichen entfernen' : 'Lesezeichen setzen'}</span>
        </button>
      )}
      <div className="my-1 border-t border-zinc-100 dark:border-zinc-800" role="separator" />
      {!isTsk && (
        <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wide text-zinc-400">Öffnen mit</p>
      )}
      {viewerOptions.map((opt) => {
        const Icon = VIEWER_ICONS[opt.kind] ?? Eye
        return (
          <button
            key={opt.kind}
            type="button"
            role="menuitem"
            className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-zinc-100 dark:hover:bg-zinc-800"
            onClick={() => {
              onOpenViewer(opt.kind)
              onClose()
            }}
          >
            <Icon className="h-4 w-4 shrink-0 text-sky-500" />
            <span className="truncate">{opt.label}</span>
          </button>
        )
      })}

      {!isTsk && viewerOptions.length > 0 && (
        <div className="my-1 border-t border-zinc-100 dark:border-zinc-800" role="separator" />
      )}

      {onEditFolderDescription && (
        <button
          type="button"
          role="menuitem"
          className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-zinc-100 dark:hover:bg-zinc-800"
          onClick={() => {
            onEditFolderDescription()
            onClose()
          }}
        >
          <FileText className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>Ordnerbeschreibung bearbeiten</span>
        </button>
      )}
      {onOpenE2Editor && (
        <button
          type="button"
          role="menuitem"
          disabled={!canWrite}
          className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-violet-50 disabled:opacity-40 dark:hover:bg-violet-950/30"
          onClick={() => {
            onOpenE2Editor()
            onClose()
          }}
        >
          <ExternalLink className="h-4 w-4 shrink-0 text-violet-700" />
          <span>In E2 bearbeiten…</span>
        </button>
      )}
      {onOpenEt2Editor && (
        <button
          type="button"
          role="menuitem"
          disabled={!canWrite}
          className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-blue-50 disabled:opacity-40 dark:hover:bg-blue-950/30"
          onClick={() => {
            onOpenEt2Editor()
            onClose()
          }}
        >
          <ExternalLink className="h-4 w-4 shrink-0 text-blue-700" />
          <span>In ET2 bearbeiten…</span>
        </button>
      )}

      {!isTsk && (
        <button
          type="button"
          role="menuitem"
          className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-zinc-100 dark:hover:bg-zinc-800"
          onClick={() => {
            onCreateOrEditMetadata()
            onClose()
          }}
        >
          {hasSidecar ? (
            <Pencil className="h-4 w-4 text-blue-700" />
          ) : (
            <FileJson className="h-4 w-4 text-blue-700" />
          )}
          {hasSidecar ? 'Metadaten bearbeiten' : 'Metadaten-JSON erstellen'}
        </button>
      )}
      {onRename && (
        <button
          type="button"
          role="menuitem"
          disabled={!canWrite}
          className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-zinc-100 disabled:opacity-40 dark:hover:bg-zinc-800"
          onClick={() => {
            onRename()
            onClose()
          }}
        >
          <Pencil className="h-4 w-4 shrink-0 text-blue-700" />
          <span>Datei umbenennen…</span>
        </button>
      )}
      {onDelete && (
        <>
          <div className="my-1 border-t border-zinc-100 dark:border-zinc-800" role="separator" />
          <button
            type="button"
            role="menuitem"
            disabled={!canWrite}
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-red-700 hover:bg-red-50 disabled:opacity-40 dark:text-red-300 dark:hover:bg-red-950/40"
            onClick={() => {
              onDelete()
              onClose()
            }}
          >
            <Trash2 className="h-4 w-4 shrink-0" />
            <span>Datei löschen…</span>
          </button>
        </>
      )}
      {!canWrite && (
        <p className="border-t border-zinc-100 px-3 py-2 text-[11px] text-amber-700 dark:border-zinc-800 dark:text-amber-300">
          Sidecar speichern: Ordner mit Chrome/Edge (Schreibzugriff) öffnen.
        </p>
      )}
    </div>
  )
}
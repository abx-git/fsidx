import { CheckSquare, ExternalLink, Loader2, Maximize2, Minimize2 } from 'lucide-react'
import { createPortal } from 'react-dom'
import { Et2Embed } from './Et2Embed'
import { openEt2EditorTab } from '../../lib/et2/et2-editor-tab'

interface Et2DetailPanelProps {
  filePath: string
  fileName: string
  json: string
  loading: boolean
  loadError: string | null
  canWrite: boolean
  fullscreen: boolean
  onToggleFullscreen: () => void
  onWidenPanel?: () => void
}

export function Et2DetailPanel({
  fileName,
  json,
  loading,
  loadError,
  canWrite,
  fullscreen,
  onToggleFullscreen,
  filePath,
}: Et2DetailPanelProps) {
  const panel = (
    <div
      className={
        fullscreen
          ? 'fixed inset-0 z-[1100] flex h-dvh w-screen max-w-none flex-col overflow-hidden bg-white dark:bg-zinc-950'
          : 'flex h-full min-h-0 flex-col overflow-hidden'
      }
    >
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-zinc-200 px-3 py-2 dark:border-zinc-800">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-blue-900 dark:text-blue-200">
            <CheckSquare className="h-4 w-4" />
            ET2 Aufgaben-Board
          </p>
          <p className="truncate font-mono text-[10px] text-zinc-500" title={fileName}>
            {fileName}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-[10px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
            Vorschau
          </span>
          {canWrite && !loading && !loadError && (
            <button
              type="button"
              onClick={() => openEt2EditorTab(filePath)}
              className="inline-flex items-center gap-1 rounded-md border border-blue-300 bg-blue-50 px-2 py-1 text-[10px] font-semibold text-blue-900 hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-100"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              In ET2 bearbeiten…
            </button>
          )}
          <button
            type="button"
            onClick={onToggleFullscreen}
            className="rounded-md border border-zinc-200 p-1 dark:border-zinc-700"
            title={fullscreen ? 'Vollbild beenden' : 'Vollbild'}
          >
            {fullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        {loading && (
          <p className="flex items-center justify-center gap-2 py-12 text-sm text-zinc-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            Wird geladen…
          </p>
        )}
        {!loading && loadError && (
          <p className="m-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
            {loadError}
          </p>
        )}
        {!loading && !loadError && (
          <Et2Embed
            hostFileId={filePath}
            json={json}
            canWrite={false}
            hostJsonPushMode="session"
            className="min-h-0 flex-1"
          />
        )}
      </div>
    </div>
  )

  return fullscreen ? createPortal(panel, document.body) : panel
}
import { ExternalLink } from 'lucide-react'
import { Et2Embed } from '../et2/Et2Embed'
import { openEt2EditorTab } from '../../lib/et2/et2-editor-tab'
import { ViewerShell } from './ViewerShell'

export interface Et2BoardViewerSlice {
  json: string
  loading: boolean
  error: string | null
  canWrite: boolean
}

interface Et2BoardViewerProps {
  fileName: string
  filePath: string
  onClose: () => void
  showBackButton?: boolean
  fillHeight?: boolean
  et2: Et2BoardViewerSlice
}

export function Et2BoardViewer({
  fileName,
  filePath,
  onClose,
  showBackButton,
  fillHeight = false,
  et2,
}: Et2BoardViewerProps) {
  const toolbar = (
    <div className="flex flex-wrap items-center gap-2">
      <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-[10px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
        Vorschau
      </span>
      {et2.canWrite && !et2.loading && !et2.error && (
        <button
          type="button"
          onClick={() => openEt2EditorTab(filePath)}
          className="inline-flex items-center gap-1 rounded-lg border border-blue-300 bg-blue-50 px-2 py-1 text-xs font-medium text-blue-900 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-100"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          In ET2 bearbeiten…
        </button>
      )}
    </div>
  )

  return (
    <ViewerShell
      title={`ET2 · ${fileName}`}
      subtitle={filePath}
      onClose={onClose}
      showBackButton={showBackButton}
      fillHeight={fillHeight}
      loading={et2.loading}
      error={et2.error}
      toolbar={toolbar}
    >
      {!et2.loading && !et2.error && (
        <div
          className={
            fillHeight
              ? 'flex h-full min-h-0 flex-1 flex-col overflow-auto'
              : 'flex min-h-[min(50vh,600px)] flex-1 flex-col overflow-auto'
          }
        >
          <Et2Embed
            hostFileId={filePath}
            json={et2.json}
            canWrite={false}
            hostJsonPushMode="session"
            className="min-h-0 flex-1"
          />
        </div>
      )}
    </ViewerShell>
  )
}
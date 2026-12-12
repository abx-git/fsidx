import { Loader2, Save } from 'lucide-react'
import type { FileSourceStore } from '../../lib/file-sources'
import { useSpickzettelDocument } from './useSpickzettelDocument'
import { SpickzettelWorkspace } from './components/SpickzettelWorkspace'
import { ViewerShell } from '../../components/viewers/ViewerShell'

type Props = {
  fileName: string
  filePath: string
  fileSources: FileSourceStore | null
  onClose: () => void
  showBackButton?: boolean
  onPersisted?: (stats: { size: number; lastModified: number }) => void
}

export function SpickzettelViewer({
  fileName,
  filePath,
  fileSources,
  onClose,
  showBackButton,
  onPersisted,
}: Props) {
  const { doc, updateDoc, loading, error, dirty, saving, saveError, canWrite, save } =
    useSpickzettelDocument(filePath, fileSources, {
      autosave: true,
      onPersisted,
    })

  const toolbar = (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      {dirty && (
        <span className="rounded bg-amber-100 px-2 py-0.5 text-amber-900 dark:bg-amber-950 dark:text-amber-100">
          Geändert
        </span>
      )}
      {saveError && <span className="text-red-600 dark:text-red-400">{saveError}</span>}
      <button
        type="button"
        disabled={!dirty || saving || !canWrite}
        onClick={() => void save()}
        className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 px-2 py-1 disabled:opacity-40 dark:border-zinc-600"
      >
        {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
        Speichern
      </button>
    </div>
  )

  return (
    <ViewerShell
      title={`Spickzettel: ${doc?.title ?? fileName}`}
      subtitle={filePath}
      onClose={onClose}
      showBackButton={showBackButton}
      fillHeight
      loading={loading}
      error={error}
      toolbar={toolbar}
    >
      {doc && (
        <SpickzettelWorkspace
          doc={doc}
          onChange={(next) => updateDoc(next)}
        />
      )}
    </ViewerShell>
  )
}
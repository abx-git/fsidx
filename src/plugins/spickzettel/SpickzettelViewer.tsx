import { BookOpen, Download, FileCode2, FileUp, Loader2, Save } from 'lucide-react'
import { useCallback, useRef, useState } from 'react'
import type { FileSourceStore } from '../../lib/file-sources'
import { useSpickzettelDocument } from './useSpickzettelDocument'
import { SpickzettelWorkspace } from './components/SpickzettelWorkspace'
import { ViewerShell } from '../../components/viewers/ViewerShell'
import { downloadSpickzettelHtml } from './spickzettel-export-html'
import {
  downloadSpickzettelJson,
  loadBundledGitWorkflowExample,
  pickSpickzettelJsonWithFilePicker,
  prepareImportedSpickzettelDocument,
  readSpickzettelJsonFromFile,
  spickzettelExportBaseName,
  spickzettelImportAcceptAttribute,
} from './spickzettel-import-export'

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

  const importInputRef = useRef<HTMLInputElement>(null)
  const [importError, setImportError] = useState<string | null>(null)
  const [importing, setImporting] = useState(false)
  const [workspaceEpoch, setWorkspaceEpoch] = useState(0)

  const confirmReplaceForImport = useCallback(() => {
    if (!dirty) return true
    return window.confirm(
      'Ungespeicherte Änderungen werden durch den Import ersetzt. Trotzdem importieren?',
    )
  }, [dirty])

  const applyImportedDocument = useCallback(
    (imported: ReturnType<typeof loadBundledGitWorkflowExample>) => {
      const next = prepareImportedSpickzettelDocument(imported)
      updateDoc(next)
      setWorkspaceEpoch((n) => n + 1)
    },
    [updateDoc],
  )

  const handleImportDocument = useCallback(
    async (imported: ReturnType<typeof loadBundledGitWorkflowExample>) => {
      if (!confirmReplaceForImport()) return
      setImportError(null)
      applyImportedDocument(imported)
    },
    [applyImportedDocument, confirmReplaceForImport],
  )

  const onImportFromDisk = useCallback(async () => {
    if (!confirmReplaceForImport()) return
    setImportError(null)
    setImporting(true)
    try {
      const picked = await pickSpickzettelJsonWithFilePicker()
      if (picked) {
        applyImportedDocument(picked)
        return
      }
      importInputRef.current?.click()
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Import fehlgeschlagen')
    } finally {
      setImporting(false)
    }
  }, [applyImportedDocument, confirmReplaceForImport])

  const onImportFileInput = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      e.target.value = ''
      if (!file) return
      if (!confirmReplaceForImport()) return
      setImportError(null)
      setImporting(true)
      try {
        const imported = await readSpickzettelJsonFromFile(file)
        applyImportedDocument(imported)
      } catch (err) {
        setImportError(err instanceof Error ? err.message : 'Import fehlgeschlagen')
      } finally {
        setImporting(false)
      }
    },
    [applyImportedDocument, confirmReplaceForImport],
  )

  const onLoadGitExample = useCallback(async () => {
    try {
      await handleImportDocument(loadBundledGitWorkflowExample())
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Beispiel konnte nicht geladen werden')
    }
  }, [handleImportDocument])

  const exportBaseName = spickzettelExportBaseName(fileName)

  const onExportJson = useCallback(() => {
    if (!doc) return
    const suffix = fileName.toLowerCase().endsWith('.spickzettel.json') ? '.spickzettel.json' : '.json'
    downloadSpickzettelJson(doc, `${exportBaseName}${suffix}`)
  }, [doc, exportBaseName, fileName])

  const onExportHtml = useCallback(() => {
    if (!doc) return
    downloadSpickzettelHtml(doc, `${exportBaseName}.html`)
  }, [doc, exportBaseName])

  const toolbar = (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      {dirty && (
        <span className="rounded bg-amber-100 px-2 py-0.5 text-amber-900 dark:bg-amber-950 dark:text-amber-100">
          Geändert
        </span>
      )}
      {saveError && <span className="text-red-600 dark:text-red-400">{saveError}</span>}
      {importError && <span className="text-red-600 dark:text-red-400">{importError}</span>}
      <button
        type="button"
        disabled={importing || !doc}
        onClick={() => void onLoadGitExample()}
        className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 px-2 py-1 disabled:opacity-40 dark:border-zinc-600"
        title="Beispiel-Katalog Git-Workflow einlesen"
      >
        <BookOpen className="h-3.5 w-3.5" />
        Git-Beispiel
      </button>
      <button
        type="button"
        disabled={importing || !doc}
        onClick={() => void onImportFromDisk()}
        className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 px-2 py-1 disabled:opacity-40 dark:border-zinc-600"
      >
        {importing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileUp className="h-3.5 w-3.5" />}
        Importieren
      </button>
      <button
        type="button"
        disabled={!doc}
        onClick={onExportJson}
        className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 px-2 py-1 disabled:opacity-40 dark:border-zinc-600"
      >
        <Download className="h-3.5 w-3.5" />
        JSON exportieren
      </button>
      <button
        type="button"
        disabled={!doc}
        onClick={onExportHtml}
        className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 px-2 py-1 disabled:opacity-40 dark:border-zinc-600"
        title="Statische HTML-Seite ohne Bedienelemente"
      >
        <FileCode2 className="h-3.5 w-3.5" />
        HTML exportieren
      </button>
      <input
        ref={importInputRef}
        type="file"
        accept={spickzettelImportAcceptAttribute()}
        className="hidden"
        onChange={(e) => void onImportFileInput(e)}
      />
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
          key={workspaceEpoch}
          doc={doc}
          onChange={(next) => updateDoc(next)}
        />
      )}
    </ViewerShell>
  )
}
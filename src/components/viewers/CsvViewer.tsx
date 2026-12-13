import { useCallback, useEffect, useRef } from 'react'
import {
  ClipboardPaste,
  Copy,
  Loader2,
  Plus,
  Rows3,
  Save,
  Table2,
  Type,
} from 'lucide-react'
import type { CsvViewMode } from '../../hooks/useCsvDocument'
import type { CsvFormat } from '../../lib/csv/csv-format'
import { csvTextFromGrid, gridFromCsvText } from '../../lib/csv/csv-format'
import { copyTextToClipboard } from '../../lib/clipboard'
import { ViewerShell } from './ViewerShell'

interface CsvViewerProps {
  fileName: string
  filePath: string
  content: string
  rows: string[][]
  onContentChange: (value: string) => void
  onCellChange: (rowIndex: number, colIndex: number, value: string) => void
  onAppendRow: () => void
  onAppendColumn: () => void
  format: CsvFormat
  onFormatChange: (patch: Partial<CsvFormat>) => void
  viewMode: CsvViewMode
  onViewModeChange: (mode: CsvViewMode) => void
  loading: boolean
  error: string | null
  onClose: () => void
  showBackButton?: boolean
  canWrite?: boolean
  saving?: boolean
  saveError?: string | null
  dirty?: boolean
  onSave?: () => Promise<void>
}

export function CsvViewer({
  fileName,
  filePath,
  content,
  rows,
  onContentChange,
  onCellChange,
  onAppendRow,
  onAppendColumn,
  format,
  onFormatChange,
  viewMode,
  onViewModeChange,
  loading,
  error,
  onClose,
  showBackButton,
  canWrite = false,
  saving = false,
  saveError,
  dirty = false,
  onSave,
}: CsvViewerProps) {
  const tableWrapRef = useRef<HTMLDivElement>(null)

  const tabClass = (active: boolean) =>
    `inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
      active
        ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
        : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800'
    }`

  const handleCopyCsv = useCallback(async () => {
    const text = viewMode === 'text' ? content : csvTextFromGrid(rows, format)
    await copyTextToClipboard(text)
  }, [viewMode, content, rows, format])

  const handlePasteCsv = useCallback(async () => {
    if (!canWrite) return
    let clip = ''
    try {
      clip = await navigator.clipboard.readText()
    } catch {
      return
    }
    if (!clip.trim()) return
    const grid = gridFromCsvText(clip, format)
    if (viewMode === 'text') {
      onContentChange(clip)
    } else {
      onContentChange(csvTextFromGrid(grid, format))
    }
  }, [canWrite, format, viewMode, onContentChange])

  useEffect(() => {
    if (viewMode !== 'table' || !canWrite) return
    const root = tableWrapRef.current
    if (!root) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return
      if (e.key === 'c' || e.key === 'C') {
        e.preventDefault()
        void handleCopyCsv()
      }
      if (e.key === 'v' || e.key === 'V') {
        e.preventDefault()
        void handlePasteCsv()
      }
    }
    root.addEventListener('keydown', onKeyDown)
    return () => root.removeEventListener('keydown', onKeyDown)
  }, [viewMode, canWrite, handleCopyCsv, handlePasteCsv])

  const toolbar = (
    <div className="flex w-full min-w-0 flex-wrap items-center gap-2">
      <div className="flex flex-wrap items-center gap-1">
        <button type="button" className={tabClass(viewMode === 'table')} onClick={() => onViewModeChange('table')}>
          <Table2 className="h-3.5 w-3.5" />
          Tabelle
        </button>
        <button type="button" className={tabClass(viewMode === 'text')} onClick={() => onViewModeChange('text')}>
          <Type className="h-3.5 w-3.5" />
          Text
        </button>
      </div>
      <label className="flex items-center gap-1 text-[11px] text-zinc-600 dark:text-zinc-400">
        Trennzeichen
        <input
          type="text"
          maxLength={1}
          value={format.delimiter}
          onChange={(e) => onFormatChange({ delimiter: e.target.value || ',' })}
          className="w-8 rounded border border-zinc-300 bg-white px-1 py-0.5 font-mono text-center text-xs dark:border-zinc-600 dark:bg-zinc-900"
          aria-label="CSV-Trennzeichen"
        />
      </label>
      <label className="flex items-center gap-1 text-[11px] text-zinc-600 dark:text-zinc-400">
        Text-Marker
        <input
          type="text"
          maxLength={1}
          value={format.quote}
          onChange={(e) => onFormatChange({ quote: e.target.value || '"' })}
          className="w-8 rounded border border-zinc-300 bg-white px-1 py-0.5 font-mono text-center text-xs dark:border-zinc-600 dark:bg-zinc-900"
          aria-label="CSV-Text-Marker"
        />
      </label>
      <button
        type="button"
        onClick={() => void handleCopyCsv()}
        className="inline-flex items-center gap-1 rounded-md border border-zinc-300 px-2 py-0.5 text-[11px] font-medium dark:border-zinc-600"
        title="CSV-Text in die Zwischenablage"
      >
        <Copy className="h-3 w-3" />
        Kopieren
      </button>
      {canWrite && (
        <button
          type="button"
          onClick={() => void handlePasteCsv()}
          className="inline-flex items-center gap-1 rounded-md border border-zinc-300 px-2 py-0.5 text-[11px] font-medium dark:border-zinc-600"
          title="CSV-Text aus der Zwischenablage einfügen"
        >
          <ClipboardPaste className="h-3 w-3" />
          Einfügen
        </button>
      )}
      {canWrite && viewMode === 'table' && (
        <>
          <button
            type="button"
            onClick={onAppendRow}
            className="inline-flex items-center gap-1 rounded-md border border-zinc-300 px-2 py-0.5 text-[11px] font-medium dark:border-zinc-600"
          >
            <Plus className="h-3 w-3" />
            Zeile
          </button>
          <button
            type="button"
            onClick={onAppendColumn}
            className="inline-flex items-center gap-1 rounded-md border border-zinc-300 px-2 py-0.5 text-[11px] font-medium dark:border-zinc-600"
          >
            <Rows3 className="h-3 w-3" />
            Spalte
          </button>
        </>
      )}
      {canWrite && onSave && (
        <button
          type="button"
          disabled={!dirty || saving}
          onClick={() => void onSave()}
          className="ml-auto inline-flex items-center gap-1 rounded-md bg-emerald-700 px-2 py-0.5 text-[11px] font-medium text-white disabled:opacity-40"
        >
          {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
          Speichern
        </button>
      )}
    </div>
  )

  return (
    <ViewerShell
      title={fileName}
      subtitle={filePath}
      onClose={onClose}
      showBackButton={showBackButton}
      loading={loading}
      error={error}
      toolbar={toolbar}
    >
      {saveError && (
        <p className="border-b border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
          {saveError}
        </p>
      )}
      {viewMode === 'text' ? (
        <textarea
          value={content}
          onChange={(e) => onContentChange(e.target.value)}
          readOnly={!canWrite}
          spellCheck={false}
          className="m-0 min-h-[50vh] w-full resize-y border-0 bg-zinc-50 p-4 font-mono text-sm leading-relaxed text-zinc-900 outline-none dark:bg-zinc-900 dark:text-zinc-100"
          aria-label="CSV als Text"
        />
      ) : (
        <div
          ref={tableWrapRef}
          tabIndex={0}
          className="min-h-[50vh] p-4 outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
          aria-label="CSV-Tabelle"
        >
          <p className="mb-3 text-xs text-zinc-500 dark:text-zinc-400">
            Strg/Cmd+C und Strg/Cmd+V kopieren bzw. fügen CSV-Text ein. Trennzeichen und Text-Marker gelten für
            Tabelle und Text.
          </p>
          <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-700">
            <table className="w-full border-collapse text-sm">
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td className="px-3 py-6 text-center text-zinc-500">Leere Tabelle.</td>
                  </tr>
                ) : (
                  rows.map((row, ri) => (
                    <tr key={ri} className={ri === 0 ? 'bg-zinc-50 dark:bg-zinc-900' : undefined}>
                      {row.map((cell, ci) => (
                        <td
                          key={ci}
                          className="min-w-[80px] border border-zinc-200 p-0 align-top dark:border-zinc-700"
                        >
                          <input
                            type="text"
                            value={cell}
                            readOnly={!canWrite}
                            onChange={(e) => onCellChange(ri, ci, e.target.value)}
                            className="w-full min-w-[72px] border-0 bg-transparent px-2 py-1 font-mono text-xs outline-none focus:bg-emerald-50/80 dark:focus:bg-emerald-950/30"
                          />
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </ViewerShell>
  )
}
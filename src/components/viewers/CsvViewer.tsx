import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Copy,
  Loader2,
  Plus,
  Rows3,
  Save,
  Search,
  Table2,
  Trash2,
  Type,
} from 'lucide-react'
import type { CsvViewMode } from '../../hooks/useCsvDocument'
import type { CsvFormat } from '../../lib/csv/csv-format'
import { csvTextFromGrid, gridFromCsvText, normalizeCsvGrid } from '../../lib/csv/csv-format'
import {
  cellMatchKey,
  csvTextForGridSelection,
  findCellMatches,
  rangeSelectIndices,
  toggleIndexInSet,
} from '../../lib/csv/csv-grid-ops'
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
  onDeleteRows: (indices: number[]) => void
  onDeleteColumns: (indices: number[]) => void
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

function colLabel(index: number): string {
  let n = index
  let label = ''
  do {
    label = String.fromCharCode(65 + (n % 26)) + label
    n = Math.floor(n / 26) - 1
  } while (n >= 0)
  return label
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
  onDeleteRows,
  onDeleteColumns,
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
  const searchInputRef = useRef<HTMLInputElement>(null)
  const cellRefs = useRef(new Map<string, HTMLTableCellElement>())

  const [selectedRows, setSelectedRows] = useState<Set<number>>(() => new Set())
  const [selectedCols, setSelectedCols] = useState<Set<number>>(() => new Set())
  const [rowAnchor, setRowAnchor] = useState<number | null>(null)
  const [colAnchor, setColAnchor] = useState<number | null>(null)

  const [searchQuery, setSearchQuery] = useState('')
  const [activeMatch, setActiveMatch] = useState(0)

  const grid = useMemo(() => normalizeCsvGrid(rows), [rows])
  const colCount = grid[0]?.length ?? 0

  const matches = useMemo(
    () => (viewMode === 'table' ? findCellMatches(grid, searchQuery) : []),
    [grid, searchQuery, viewMode],
  )

  const matchKeys = useMemo(() => new Set(matches.map(cellMatchKey)), [matches])

  useEffect(() => {
    if (activeMatch >= matches.length) setActiveMatch(matches.length > 0 ? 0 : 0)
  }, [matches.length, activeMatch])

  useEffect(() => {
    if (viewMode !== 'table' || matches.length === 0) return
    const coord = matches[activeMatch]
    if (!coord) return
    const el = cellRefs.current.get(cellMatchKey(coord))
    el?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [activeMatch, matches, viewMode])

  const hasSelection = selectedRows.size > 0 || selectedCols.size > 0

  const tabClass = (active: boolean) =>
    `inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
      active
        ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
        : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800'
    }`

  const handleCopyFull = useCallback(async () => {
    const text = viewMode === 'text' ? content : csvTextFromGrid(grid, format)
    await copyTextToClipboard(text)
  }, [viewMode, content, grid, format])

  const handleCopySelection = useCallback(async () => {
    const text = csvTextForGridSelection(grid, selectedRows, selectedCols, format)
    await copyTextToClipboard(text)
  }, [grid, selectedRows, selectedCols, format])

  const handlePasteCsv = useCallback(async () => {
    if (!canWrite) return
    let clip = ''
    try {
      clip = await navigator.clipboard.readText()
    } catch {
      return
    }
    if (!clip.trim()) return
    const parsed = gridFromCsvText(clip, format)
    if (viewMode === 'text') {
      onContentChange(clip)
    } else {
      onContentChange(csvTextFromGrid(parsed, format))
    }
  }, [canWrite, format, viewMode, onContentChange])

  const copyForShortcut = useCallback(() => {
    if (viewMode === 'table' && hasSelection) return handleCopySelection()
    return handleCopyFull()
  }, [viewMode, hasSelection, handleCopySelection, handleCopyFull])

  useEffect(() => {
    if (viewMode !== 'table') return
    const root = tableWrapRef.current
    if (!root) return
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
        e.preventDefault()
        searchInputRef.current?.focus()
        return
      }
      if (!(e.ctrlKey || e.metaKey)) return
      if (e.key === 'c' || e.key === 'C') {
        e.preventDefault()
        void copyForShortcut()
      }
      if (e.key === 'v' || e.key === 'V') {
        if (!canWrite) return
        e.preventDefault()
        void handlePasteCsv()
      }
    }
    root.addEventListener('keydown', onKeyDown)
    return () => root.removeEventListener('keydown', onKeyDown)
  }, [viewMode, canWrite, copyForShortcut, handlePasteCsv])

  const selectRow = (ri: number, e: React.MouseEvent) => {
    if (e.shiftKey && rowAnchor != null) {
      setSelectedRows(rangeSelectIndices(rowAnchor, ri, grid.length))
    } else if (e.ctrlKey || e.metaKey) {
      setSelectedRows(toggleIndexInSet(selectedRows, ri))
      setRowAnchor(ri)
    } else {
      setSelectedRows(new Set([ri]))
      setRowAnchor(ri)
    }
  }

  const selectCol = (ci: number, e: React.MouseEvent) => {
    if (e.shiftKey && colAnchor != null) {
      setSelectedCols(rangeSelectIndices(colAnchor, ci, colCount))
    } else if (e.ctrlKey || e.metaKey) {
      setSelectedCols(toggleIndexInSet(selectedCols, ci))
      setColAnchor(ci)
    } else {
      setSelectedCols(new Set([ci]))
      setColAnchor(ci)
    }
  }

  const clearSelection = () => {
    setSelectedRows(new Set())
    setSelectedCols(new Set())
    setRowAnchor(null)
    setColAnchor(null)
  }

  const toolbar = (
    <div className="flex w-full min-w-0 flex-col gap-2">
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
          onClick={() => void handleCopyFull()}
          className="inline-flex items-center gap-1 rounded-md border border-zinc-300 px-2 py-0.5 text-[11px] font-medium dark:border-zinc-600"
          title="Gesamte Datei als CSV in die Zwischenablage"
        >
          <Copy className="h-3 w-3" />
          Alles kopieren
        </button>
        {viewMode === 'table' && hasSelection && (
          <button
            type="button"
            onClick={() => void handleCopySelection()}
            className="inline-flex items-center gap-1 rounded-md border border-emerald-400 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-100"
            title="Ausgewählte Zeilen und/oder Spalten als CSV kopieren"
          >
            <Copy className="h-3 w-3" />
            Auswahl kopieren
          </button>
        )}
        {canWrite && (
          <button
            type="button"
            onClick={() => void handlePasteCsv()}
            className="inline-flex items-center gap-1 rounded-md border border-zinc-300 px-2 py-0.5 text-[11px] font-medium dark:border-zinc-600"
            title="CSV-Text aus der Zwischenablage einfügen (ersetzt Inhalt)"
          >
            <ClipboardPaste className="h-3 w-3" />
            Einfügen
          </button>
        )}
        {canWrite && viewMode === 'table' && selectedRows.size > 0 && (
          <button
            type="button"
            onClick={() => {
              onDeleteRows([...selectedRows])
              clearSelection()
            }}
            className="inline-flex items-center gap-1 rounded-md border border-red-300 px-2 py-0.5 text-[11px] font-medium text-red-800 dark:border-red-800 dark:text-red-200"
          >
            <Trash2 className="h-3 w-3" />
            Zeilen löschen
          </button>
        )}
        {canWrite && viewMode === 'table' && selectedCols.size > 0 && (
          <button
            type="button"
            onClick={() => {
              onDeleteColumns([...selectedCols])
              clearSelection()
            }}
            className="inline-flex items-center gap-1 rounded-md border border-red-300 px-2 py-0.5 text-[11px] font-medium text-red-800 dark:border-red-800 dark:text-red-200"
          >
            <Trash2 className="h-3 w-3" />
            Spalten löschen
          </button>
        )}
        {viewMode === 'table' && hasSelection && (
          <button
            type="button"
            onClick={clearSelection}
            className="inline-flex items-center gap-1 rounded-md border border-zinc-300 px-2 py-0.5 text-[10px] font-medium dark:border-zinc-600"
          >
            Auswahl aufheben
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
      {viewMode === 'table' && (
        <div className="flex flex-wrap items-center gap-2">
          <Search className="h-3.5 w-3.5 text-zinc-400" aria-hidden />
          <input
            ref={searchInputRef}
            type="search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value)
              setActiveMatch(0)
            }}
            placeholder="In Zellen suchen…"
            className="min-w-[140px] flex-1 rounded-md border border-zinc-300 bg-white px-2 py-0.5 text-xs dark:border-zinc-600 dark:bg-zinc-900"
            aria-label="CSV-Tabelle durchsuchen"
          />
          <span className="text-[10px] tabular-nums text-zinc-500">
            {matches.length === 0
              ? searchQuery.trim()
                ? 'Keine Treffer'
                : '—'
              : `${activeMatch + 1} / ${matches.length}`}
          </span>
          <button
            type="button"
            disabled={matches.length === 0}
            onClick={() => setActiveMatch((i) => (i <= 0 ? matches.length - 1 : i - 1))}
            className="rounded border border-zinc-300 p-0.5 disabled:opacity-40 dark:border-zinc-600"
            title="Vorheriger Treffer"
          >
            <ChevronUp className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={matches.length === 0}
            onClick={() => setActiveMatch((i) => (i + 1) % matches.length)}
            className="rounded border border-zinc-300 p-0.5 disabled:opacity-40 dark:border-zinc-600"
            title="Nächster Treffer"
          >
            <ChevronDown className="h-3.5 w-3.5" />
          </button>
        </div>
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
            Zeilennummer oder Spaltenkopf anklicken (Shift Bereich, Strg/Cmd umschalten). Strg/Cmd+F Suche.
            Strg/Cmd+C kopiert die Auswahl, sonst die ganze Datei.
          </p>
          <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-700">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-zinc-100 dark:bg-zinc-800/80">
                  <th className="sticky left-0 z-10 w-10 border border-zinc-200 bg-zinc-100 px-1 py-0.5 text-[10px] font-normal text-zinc-500 dark:border-zinc-700 dark:bg-zinc-800">
                    #
                  </th>
                  {Array.from({ length: colCount }, (_, ci) => (
                    <th
                      key={ci}
                      className={`min-w-[72px] cursor-pointer select-none border border-zinc-200 px-2 py-1 text-center text-[10px] font-semibold ${
                        selectedCols.has(ci)
                          ? 'bg-sky-200/90 text-sky-950 dark:bg-sky-900/60 dark:text-sky-100'
                          : 'text-zinc-600 dark:text-zinc-300'
                      }`}
                      onClick={(e) => selectCol(ci, e)}
                      title="Spalte auswählen"
                    >
                      {colLabel(ci)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {grid.length === 0 ? (
                  <tr>
                    <td colSpan={Math.max(colCount, 1) + 1} className="px-3 py-6 text-center text-zinc-500">
                      Leere Tabelle.
                    </td>
                  </tr>
                ) : (
                  grid.map((row, ri) => (
                    <tr
                      key={ri}
                      className={selectedRows.has(ri) ? 'bg-sky-50/80 dark:bg-sky-950/25' : undefined}
                    >
                      <th
                        className={`sticky left-0 z-10 w-10 cursor-pointer select-none border border-zinc-200 px-1 py-0.5 text-center text-[10px] font-medium tabular-nums ${
                          selectedRows.has(ri)
                            ? 'bg-sky-200/90 text-sky-950 dark:bg-sky-900/60 dark:text-sky-100'
                            : 'bg-zinc-50 text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900'
                        }`}
                        onClick={(e) => selectRow(ri, e)}
                        title="Zeile auswählen"
                      >
                        {ri + 1}
                      </th>
                      {row.map((cell, ci) => {
                        const key = cellMatchKey({ row: ri, col: ci })
                        const isMatch = matchKeys.has(key)
                        const isActive =
                          matches.length > 0 &&
                          matches[activeMatch]?.row === ri &&
                          matches[activeMatch]?.col === ci
                        const colSelected = selectedCols.has(ci)
                        return (
                          <td
                            key={ci}
                            ref={(el) => {
                              if (el) cellRefs.current.set(key, el)
                              else cellRefs.current.delete(key)
                            }}
                            className={`min-w-[80px] border border-zinc-200 p-0 align-top dark:border-zinc-700 ${
                              isActive
                                ? 'ring-2 ring-inset ring-amber-500'
                                : isMatch
                                  ? 'bg-amber-100/80 dark:bg-amber-950/40'
                                  : colSelected
                                    ? 'bg-sky-50/50 dark:bg-sky-950/20'
                                    : ''
                            }`}
                          >
                            <input
                              type="text"
                              value={cell}
                              readOnly={!canWrite}
                              onChange={(e) => onCellChange(ri, ci, e.target.value)}
                              className="w-full min-w-[72px] border-0 bg-transparent px-2 py-1 font-mono text-xs outline-none focus:bg-emerald-50/80 dark:focus:bg-emerald-950/30"
                            />
                          </td>
                        )
                      })}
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
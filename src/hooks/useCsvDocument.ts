import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { FileSourceStore } from '../lib/file-sources'
import { readTextFromStore, writeTextToStore } from '../lib/file-sources'
import {
  DEFAULT_CSV_FORMAT,
  type CsvFormat,
  csvTextFromGrid,
  gridFromCsvText,
  guessCsvDelimiter,
} from '../lib/csv/csv-format'
import { deleteColsFromGrid, deleteRowsFromGrid } from '../lib/csv/csv-grid-ops'
import { useEt2Autosave } from './useEt2Autosave'

export type CsvViewMode = 'table' | 'text'

type DraftEntry = {
  text: string
  dirty: boolean
  format: CsvFormat
}

const draftCache = new Map<string, DraftEntry>()

const OFFLINE_READ_MESSAGE =
  'Ordner nicht verbunden — Entwurf bleibt im Browser. Ordner erneut öffnen zum Speichern.'
const IMPORTED_INDEX_MESSAGE =
  'Index ohne Datei-Inhalt. Ordner erneut öffnen, um zu lesen und zu speichern.'

function cacheDraft(path: string, text: string, dirty: boolean, format: CsvFormat): void {
  draftCache.set(path, { text, dirty, format })
}

export function useCsvDocument(
  path: string | null,
  fileSources: FileSourceStore | null,
  options?: {
    autosave?: boolean
    onPersisted?: (stats: { size: number; lastModified: number }) => void
    selectionRevision?: number
  },
) {
  const onPersistedRef = useRef(options?.onPersisted)
  onPersistedRef.current = options?.onPersisted
  const fileSourcesRef = useRef(fileSources)
  fileSourcesRef.current = fileSources

  const loadedPathRef = useRef<string | null>(null)
  const pathRef = useRef<string | null>(path)
  pathRef.current = path

  const [content, setContent] = useState('')
  const [viewMode, setViewMode] = useState<CsvViewMode>('table')
  const [format, setFormat] = useState<CsvFormat>(DEFAULT_CSV_FORMAT)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const rows = useMemo(() => gridFromCsvText(content, format), [content, format])

  const restoreDraft = useCallback((targetPath: string) => {
    const cached = draftCache.get(targetPath)
    if (!cached) return false
    loadedPathRef.current = targetPath
    setContent(cached.text)
    setFormat(cached.format)
    setDirty(cached.dirty)
    setError(null)
    setLoading(false)
    return true
  }, [])

  const selectionRevision = options?.selectionRevision ?? 0
  const lastSelectionRevisionRef = useRef(selectionRevision)

  useEffect(() => {
    if (lastSelectionRevisionRef.current === selectionRevision) return
    lastSelectionRevisionRef.current = selectionRevision
    if (path) loadedPathRef.current = null
  }, [selectionRevision, path])

  useEffect(() => {
    if (!path) {
      loadedPathRef.current = null
      setError(null)
      setDirty(false)
      setViewMode('table')
      setSaveError(null)
      setLoading(false)
      return
    }

    if (restoreDraft(path)) return

    const fs = fileSourcesRef.current
    if (!fs) {
      if (loadedPathRef.current === path) {
        setError(IMPORTED_INDEX_MESSAGE)
        setLoading(false)
        return
      }
      const cached = draftCache.get(path)
      if (cached) {
        loadedPathRef.current = path
        setContent(cached.text)
        setFormat(cached.format)
        setDirty(cached.dirty)
      } else {
        setContent('')
        setDirty(false)
      }
      setError(IMPORTED_INDEX_MESSAGE)
      setLoading(false)
      return
    }

    if (loadedPathRef.current === path) {
      setLoading(false)
      setError(null)
      return
    }

    let cancelled = false
    setLoading(true)
    setError(null)
    setSaveError(null)

    readTextFromStore(fs, path)
      .then((text) => {
        if (cancelled || pathRef.current !== path) return
        const draft = draftCache.get(path)
        if (draft?.dirty) {
          setContent(draft.text)
          setFormat(draft.format)
          setDirty(true)
        } else {
          const line = text.split(/\r?\n/).find((l) => l.trim().length > 0) ?? ''
          const guessed: CsvFormat = {
            delimiter: guessCsvDelimiter(line),
            quote: '"',
          }
          setContent(text)
          setFormat(guessed)
          setDirty(false)
          cacheDraft(path, text, false, guessed)
        }
        loadedPathRef.current = path
      })
      .catch((err) => {
        if (cancelled || pathRef.current !== path) return
        const draft = draftCache.get(path)
        if (draft) {
          setContent(draft.text)
          setFormat(draft.format)
          setDirty(draft.dirty)
          setError(
            err instanceof Error
              ? `${err.message} — Entwurf aus Zwischenspeicher.`
              : 'Lesen fehlgeschlagen — Entwurf aus Zwischenspeicher.',
          )
          loadedPathRef.current = path
          return
        }
        setError(err instanceof Error ? err.message : 'Could not read file')
      })
      .finally(() => {
        if (!cancelled && pathRef.current === path) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [path, restoreDraft, selectionRevision])

  useEffect(() => {
    if (!path || fileSources) {
      if (path && fileSources && error === OFFLINE_READ_MESSAGE) {
        setError(null)
      }
      return
    }
    if (restoreDraft(path) || loadedPathRef.current === path) {
      setError(OFFLINE_READ_MESSAGE)
      setLoading(false)
    }
  }, [path, fileSources, error, restoreDraft])

  const applyContent = useCallback(
    (next: string, nextFormat?: CsvFormat) => {
      if (!path) return
      const fmt = nextFormat ?? format
      setContent(next)
      setFormat(fmt)
      setDirty(true)
      cacheDraft(path, next, true, fmt)
      setLoading(false)
    },
    [path, format],
  )

  const updateContent = useCallback(
    (next: string) => {
      applyContent(next)
    },
    [applyContent],
  )

  const updateFormat = useCallback(
    (patch: Partial<CsvFormat>) => {
      if (!path) return
      const next: CsvFormat = {
        delimiter: patch.delimiter ?? format.delimiter,
        quote: patch.quote ?? format.quote,
      }
      if (next.delimiter.length !== 1 || next.quote.length !== 1) return
      setFormat(next)
      cacheDraft(path, content, dirty, next)
    },
    [path, format, content, dirty],
  )

  const updateRows = useCallback(
    (nextRows: string[][]) => {
      if (!path) return
      const text = csvTextFromGrid(nextRows, format)
      applyContent(text)
    },
    [path, format, applyContent],
  )

  const updateCell = useCallback(
    (rowIndex: number, colIndex: number, value: string) => {
      const next = rows.map((r) => [...r])
      while (next.length <= rowIndex) next.push([])
      const row = next[rowIndex]
      while (row.length <= colIndex) row.push('')
      row[colIndex] = value
      updateRows(next)
    },
    [rows, updateRows],
  )

  const appendRow = useCallback(() => {
    const width = rows[0]?.length ?? 1
    updateRows([...rows, Array(width).fill('')])
  }, [rows, updateRows])

  const appendColumn = useCallback(() => {
    if (rows.length === 0) {
      updateRows([['']])
      return
    }
    updateRows(rows.map((r) => [...r, '']))
  }, [rows, updateRows])

  const deleteRows = useCallback(
    (indices: readonly number[]) => {
      updateRows(deleteRowsFromGrid(rows, indices))
    },
    [rows, updateRows],
  )

  const deleteColumns = useCallback(
    (indices: readonly number[]) => {
      updateRows(deleteColsFromGrid(rows, indices))
    },
    [rows, updateRows],
  )

  const save = useCallback(async (): Promise<{ size: number; lastModified: number } | null> => {
    const fs = fileSourcesRef.current
    if (!path || !fs) {
      throw new Error(OFFLINE_READ_MESSAGE)
    }
    await writeTextToStore(fs, path, content)
    cacheDraft(path, content, false, format)
    setDirty(false)
    const lastModified = Date.now()
    const stats = { size: new Blob([content]).size, lastModified }
    onPersistedRef.current?.(stats)
    return stats
  }, [path, content, format])

  const autosave = useCallback(async () => {
    setSaveError(null)
    setSaving(true)
    try {
      await save()
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Speichern fehlgeschlagen')
      throw err
    } finally {
      setSaving(false)
    }
  }, [save])

  const dirtyRef = useRef(dirty)
  dirtyRef.current = dirty

  useEffect(() => {
    const flush = () => {
      if (!dirtyRef.current || !path || !fileSourcesRef.current || !options?.autosave) return
      void save().catch(() => {})
    }
    window.addEventListener('pagehide', flush)
    window.addEventListener('beforeunload', flush)
    return () => {
      window.removeEventListener('pagehide', flush)
      window.removeEventListener('beforeunload', flush)
    }
  }, [path, save, options?.autosave])

  useEt2Autosave({
    enabled: Boolean(options?.autosave && path && fileSources),
    dirty,
    loading: false,
    save: autosave,
    debounceMs: 450,
    watch: [content, format.delimiter, format.quote],
  })

  return {
    content,
    updateContent,
    rows,
    updateRows,
    updateCell,
    appendRow,
    appendColumn,
    deleteRows,
    deleteColumns,
    format,
    updateFormat,
    viewMode,
    setViewMode,
    loading,
    error,
    dirty,
    saving,
    saveError,
    save,
  }
}

export function clearCsvDrafts(): void {
  draftCache.clear()
}
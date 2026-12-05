import { useCallback, useEffect, useRef, useState } from 'react'
import type { FileSourceStore } from '../lib/file-sources'
import { readTextFromStore, writeTextToStore } from '../lib/file-sources'
import { useEt2Autosave } from './useEt2Autosave'

export type HtmlViewMode = 'preview' | 'edit' | 'split'

type DraftEntry = {
  text: string
  dirty: boolean
}

const draftCache = new Map<string, DraftEntry>()

const OFFLINE_READ_MESSAGE =
  'Ordner nicht verbunden — Entwurf bleibt im Browser. Ordner erneut öffnen zum Speichern.'
const IMPORTED_INDEX_MESSAGE =
  'Index ohne Datei-Inhalt. Ordner erneut öffnen, um zu lesen und zu speichern.'

function cacheDraft(path: string, text: string, dirty: boolean): void {
  draftCache.set(path, { text, dirty })
}

export function useHtmlDocument(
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
  const [viewMode, setViewMode] = useState<HtmlViewMode>('preview')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const restoreDraft = useCallback((targetPath: string) => {
    const cached = draftCache.get(targetPath)
    if (!cached) return false
    loadedPathRef.current = targetPath
    setContent(cached.text)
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
      setViewMode('preview')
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
          setDirty(true)
        } else {
          setContent(text)
          setDirty(false)
          cacheDraft(path, text, false)
        }
        loadedPathRef.current = path
      })
      .catch((err) => {
        if (cancelled || pathRef.current !== path) return
        const draft = draftCache.get(path)
        if (draft) {
          setContent(draft.text)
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

  const updateContent = useCallback(
    (next: string) => {
      if (!path) return
      setContent(next)
      setDirty(true)
      cacheDraft(path, next, true)
      setLoading(false)
    },
    [path],
  )

  const save = useCallback(async (): Promise<{ size: number; lastModified: number } | null> => {
    const fs = fileSourcesRef.current
    if (!path || !fs) {
      throw new Error(OFFLINE_READ_MESSAGE)
    }
    await writeTextToStore(fs, path, content)
    cacheDraft(path, content, false)
    setDirty(false)
    const lastModified = Date.now()
    const stats = { size: new Blob([content]).size, lastModified }
    onPersistedRef.current?.(stats)
    return stats
  }, [path, content])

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
    watch: [content],
  })

  return {
    content,
    updateContent,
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

export function clearHtmlDrafts(): void {
  draftCache.clear()
}
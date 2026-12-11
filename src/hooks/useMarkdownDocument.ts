import { useCallback, useEffect, useRef, useState } from 'react'
import type { FileSourceStore } from '../lib/file-sources'
import { readTextFromStore, writeTextToStore } from '../lib/file-sources'
import { isTaskFilePath, taskIdFromPath } from '../lib/et2/paths'
import { parseTaskMd } from '../lib/et2/parse-task-md'
import { serializeTaskMd } from '../lib/et2/serialize-task-md'
import { useEt2Autosave } from './useEt2Autosave'

/** Vorschau (nur Lesen), WYSIWYG/Quelltext (MDXEditor-Toolbar) oder Folien. */
export type MarkdownViewMode = 'view' | 'rich' | 'presentation'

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

export function useMarkdownDocument(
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
  const hadFileSourcesRef = useRef(false)

  const [content, setContent] = useState('')
  const [viewMode, setViewMode] = useState<MarkdownViewMode>('view')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const restoreDraft = useCallback((targetPath: string) => {
    const cached = draftCache.get(targetPath)
    if (!cached) return false
    loadedPathRef.current = targetPath
    setContent((prev) => (prev === cached.text ? prev : cached.text))
    setDirty(cached.dirty)
    setError(null)
    setLoading(false)
    return true
  }, [])

  const selectionRevision = options?.selectionRevision ?? 0
  const lastSelectionRevisionRef = useRef(selectionRevision)
  const forceReloadRef = useRef(false)

  useEffect(() => {
    if (lastSelectionRevisionRef.current === selectionRevision) return
    lastSelectionRevisionRef.current = selectionRevision
    if (path && selectionRevision > 0) {
      forceReloadRef.current = true
      loadedPathRef.current = null
    }
  }, [selectionRevision, path])

  useEffect(() => {
    if (!path) {
      loadedPathRef.current = null
      hadFileSourcesRef.current = false
      setError(null)
      setDirty(false)
      setViewMode('view')
      setSaveError(null)
      setLoading(false)
      return
    }

    const fsJustConnected = Boolean(fileSources) && !hadFileSourcesRef.current
    hadFileSourcesRef.current = Boolean(fileSources)

    if (loadedPathRef.current === path && !forceReloadRef.current && !fsJustConnected) {
      setLoading(false)
      setError(null)
      return
    }
    const reselect = forceReloadRef.current
    forceReloadRef.current = false

    const cached = draftCache.get(path)
    if (cached?.dirty && (!loadedPathRef.current || reselect)) {
      loadedPathRef.current = path
      setContent((prev) => (prev === cached.text ? prev : cached.text))
      setDirty(true)
      setError(null)
      setLoading(false)
      return
    }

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
        setContent((prev) => (prev === cached.text ? prev : cached.text))
        setDirty(cached.dirty)
      } else {
        setContent((prev) => (prev === '' ? prev : ''))
        setDirty(false)
      }
      setError(IMPORTED_INDEX_MESSAGE)
      setLoading(false)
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
          setContent((prev) => (prev === draft.text ? prev : draft.text))
          setDirty(true)
        } else if (isTaskFilePath(path)) {
          const id = taskIdFromPath(path) ?? path
          const doc = parseTaskMd(text, id)
          setContent((prev) => (prev === doc.body ? prev : doc.body))
          setDirty(false)
          cacheDraft(path, doc.body, false)
        } else {
          setContent((prev) => (prev === text ? prev : text))
          setDirty(false)
          cacheDraft(path, text, false)
        }
        loadedPathRef.current = path
      })
      .catch((err) => {
        if (cancelled || pathRef.current !== path) return
        const draft = draftCache.get(path)
        if (draft) {
          setContent((prev) => (prev === draft.text ? prev : draft.text))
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
  }, [path, fileSources, restoreDraft])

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
    if (isTaskFilePath(path)) {
      const id = taskIdFromPath(path) ?? path
      const existing = await readTextFromStore(fs, path)
      const doc = parseTaskMd(existing, id)
      const text = serializeTaskMd({ frontmatter: doc.frontmatter, body: content })
      await writeTextToStore(fs, path, text)
    } else {
      await writeTextToStore(fs, path, content)
    }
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
      void save().catch(() => {
        /* page hide — still cached in draftCache */
      })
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

  const toggleViewMode = useCallback(() => {
    setViewMode((m) => (m === 'view' ? 'rich' : 'view'))
  }, [])

  return {
    content,
    updateContent,
    viewMode,
    setViewMode,
    toggleViewMode,
    loading,
    error,
    dirty,
    saving,
    saveError,
    save,
  }
}

export function clearMarkdownDrafts(): void {
  draftCache.clear()
}
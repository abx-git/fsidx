import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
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
  const layoutPathRef = useRef<string | null>(path)

  const [content, setContent] = useState('')
  const [loadedPath, setLoadedPath] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<MarkdownViewMode>('view')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const markLoaded = useCallback((targetPath: string) => {
    loadedPathRef.current = targetPath
    setLoadedPath(targetPath)
  }, [])

  const invalidateForPath = useCallback(() => {
    loadedPathRef.current = null
    setLoadedPath(null)
    setContent('')
    setDirty(false)
    setError(null)
    setLoading(true)
  }, [])

  const applyCachedDraftSync = useCallback(
    (targetPath: string): boolean => {
      const cached = draftCache.get(targetPath)
      if (!cached) return false
      markLoaded(targetPath)
      setContent(cached.text)
      setDirty(cached.dirty)
      setError(null)
      setLoading(false)
      return true
    },
    [markLoaded],
  )

  useLayoutEffect(() => {
    const prev = layoutPathRef.current
    layoutPathRef.current = path
    if (path === prev) return
    if (!path) {
      loadedPathRef.current = null
      setLoadedPath(null)
      return
    }
    if (loadedPathRef.current === path) return
    const cached = draftCache.get(path)
    if (cached?.dirty) {
      applyCachedDraftSync(path)
      return
    }
    if (cached && !cached.dirty) {
      markLoaded(path)
      setContent(cached.text)
      setDirty(false)
      setError(null)
      setLoading(true)
      return
    }
    invalidateForPath()
  }, [path, invalidateForPath, markLoaded, applyCachedDraftSync])

  const restoreDraft = useCallback(
    (targetPath: string) => applyCachedDraftSync(targetPath),
    [applyCachedDraftSync],
  )

  const selectionRevision = options?.selectionRevision ?? 0
  const lastLoadRevisionRef = useRef(selectionRevision)
  const loadSeqRef = useRef(0)

  useEffect(() => {
    if (lastLoadRevisionRef.current === selectionRevision) return
    lastLoadRevisionRef.current = selectionRevision
    if (!path) return
    loadedPathRef.current = null
    setLoadedPath(null)
  }, [selectionRevision, path])

  useEffect(() => {
    if (!path) {
      loadedPathRef.current = null
      hadFileSourcesRef.current = false
      setLoadedPath(null)
      setContent('')
      setError(null)
      setDirty(false)
      setViewMode('view')
      setSaveError(null)
      setLoading(false)
      return
    }

    const targetPath = path
    const loadSeq = ++loadSeqRef.current

    const fsJustConnected = Boolean(fileSources) && !hadFileSourcesRef.current
    hadFileSourcesRef.current = Boolean(fileSources)

    const mustReload = fsJustConnected || loadedPathRef.current !== targetPath

    if (!mustReload) {
      if (loadedPathRef.current === targetPath) {
        setLoadedPath(targetPath)
      }
      setLoading(false)
      setError(null)
      return
    }

    const cached = draftCache.get(targetPath)
    if (cached?.dirty) {
      markLoaded(targetPath)
      setContent(cached.text)
      setDirty(true)
      setError(null)
      setLoading(false)
      return
    }

    setContent(cached?.text ?? '')
    setDirty(false)
    setError(null)
    if (cached && !cached.dirty) {
      markLoaded(targetPath)
    } else {
      loadedPathRef.current = null
      setLoadedPath(null)
    }

    const fs = fileSourcesRef.current
    if (!fs) {
      setError(IMPORTED_INDEX_MESSAGE)
      setLoading(false)
      return
    }

    setLoading(true)
    setSaveError(null)

    const abortController = new AbortController()
    let cancelled = false

    void readTextFromStore(fs, targetPath, { signal: abortController.signal })
      .then((text) => {
        if (
          cancelled ||
          loadSeqRef.current !== loadSeq ||
          pathRef.current !== targetPath
        ) {
          return
        }
        const draft = draftCache.get(targetPath)
        if (draft?.dirty) {
          setContent(draft.text)
          setDirty(true)
        } else if (isTaskFilePath(targetPath)) {
          const id = taskIdFromPath(targetPath) ?? targetPath
          const doc = parseTaskMd(text, id)
          setContent(doc.body)
          setDirty(false)
          cacheDraft(targetPath, doc.body, false)
        } else {
          setContent(text)
          setDirty(false)
          cacheDraft(targetPath, text, false)
        }
        markLoaded(targetPath)
      })
      .catch((err) => {
        if (
          cancelled ||
          loadSeqRef.current !== loadSeq ||
          pathRef.current !== targetPath
        ) {
          return
        }
        if (err instanceof DOMException && err.name === 'AbortError') {
          return
        }
        const draft = draftCache.get(targetPath)
        if (draft) {
          setContent(draft.text)
          setDirty(draft.dirty)
          setError(
            err instanceof Error
              ? `${err.message} — Entwurf aus Zwischenspeicher.`
              : 'Lesen fehlgeschlagen — Entwurf aus Zwischenspeicher.',
          )
          markLoaded(targetPath)
          return
        }
        setError(err instanceof Error ? err.message : 'Could not read file')
      })
      .finally(() => {
        if (
          !cancelled &&
          loadSeqRef.current === loadSeq &&
          pathRef.current === targetPath
        ) {
          setLoading(false)
        }
      })

    return () => {
      cancelled = true
      abortController.abort()
    }
  }, [path, fileSources, selectionRevision, markLoaded])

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
      markLoaded(path)
      setLoading(false)
    },
    [path, markLoaded],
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
    loadedPath,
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
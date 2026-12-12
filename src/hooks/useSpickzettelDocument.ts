import { useCallback, useEffect, useRef, useState } from 'react'
import type { FileSourceStore } from '../lib/file-sources'
import { canWriteToStore, readTextFromStore, writeTextToStore } from '../lib/file-sources'
import type { CatalogDocument } from '../lib/spickzettel/catalog'
import { parseSpickzettelDocument, serializeSpickzettelDocument } from '../lib/spickzettel/parse'
import { useEt2Autosave } from './useEt2Autosave'

export function useSpickzettelDocument(
  path: string | null,
  fileSources: FileSourceStore | null,
  options?: {
    autosave?: boolean
    onPersisted?: (stats: { size: number; lastModified: number }) => void
  },
) {
  const [doc, setDoc] = useState<CatalogDocument | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const savedJsonRef = useRef('')

  const canWrite = canWriteToStore(fileSources)

  useEffect(() => {
    if (!path || !fileSources) {
      setDoc(null)
      setError(path && !fileSources ? 'Ordner erneut öffnen.' : null)
      setDirty(false)
      return
    }

    let cancelled = false
    setLoading(true)
    setError(null)

    readTextFromStore(fileSources, path)
      .then((text) => {
        if (cancelled) return
        const parsed = parseSpickzettelDocument(text)
        setDoc(parsed)
        savedJsonRef.current = serializeSpickzettelDocument(parsed)
        setDirty(false)
      })
      .catch((err) => {
        if (cancelled) return
        setDoc(null)
        setError(err instanceof Error ? err.message : 'Lesen fehlgeschlagen')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [path, fileSources])

  const updateDoc = useCallback((next: CatalogDocument | ((prev: CatalogDocument) => CatalogDocument)) => {
    setDoc((prev) => {
      if (!prev) return prev
      const merged = typeof next === 'function' ? next(prev) : next
      const serialized = serializeSpickzettelDocument(merged)
      setDirty(serialized !== savedJsonRef.current)
      return merged
    })
  }, [])

  const save = useCallback(async () => {
    if (!path || !fileSources || !doc) return
    if (!canWrite) {
      setSaveError('Kein Schreibzugriff — Ordner mit Chrome/Edge öffnen.')
      return
    }
    setSaving(true)
    setSaveError(null)
    try {
      const json = serializeSpickzettelDocument(doc)
      await writeTextToStore(fileSources, path, json)
      savedJsonRef.current = json
      setDirty(false)
      options?.onPersisted?.({
        size: new Blob([json]).size,
        lastModified: Date.now(),
      })
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Speichern fehlgeschlagen')
    } finally {
      setSaving(false)
    }
  }, [path, fileSources, doc, canWrite, options])

  useEt2Autosave({
    enabled: options?.autosave !== false && canWrite,
    dirty,
    loading,
    save,
    watch: [doc],
  })

  return {
    doc,
    updateDoc,
    loading,
    error,
    dirty,
    saving,
    saveError,
    canWrite,
    save,
  }
}
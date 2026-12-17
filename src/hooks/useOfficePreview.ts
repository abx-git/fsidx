import { useEffect, useState } from 'react'
import type { FileSourceStore } from '../lib/file-sources'
import { readBlobFromStore } from '../lib/file-sources'
import { PREVIEW_LOAD_TIMEOUT_MS, PREVIEW_LOAD_TIMEOUT_MESSAGE } from '../lib/preview-load-timeout'
import { extensionFromName } from '../lib/mime-hint'
import {
  type OpenDocumentPreview,
  type SpreadsheetPreview,
  isOpenDocumentTextExtension,
  isSpreadsheetExtension,
  parseOpenDocumentBlob,
} from '../lib/open-document-preview'
import { parseSpreadsheetBufferWithTimeout } from '../lib/spreadsheet-preview-client'

export function useSpreadsheetPreview(
  path: string | null,
  fileSources: FileSourceStore | null,
  /** z. B. lastModified aus dem Index — Vorschau nach externer Bearbeitung neu lesen. */
  fileStamp?: number,
) {
  const [data, setData] = useState<SpreadsheetPreview | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [visibilityReload, setVisibilityReload] = useState(0)

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        setVisibilityReload((n) => n + 1)
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  useEffect(() => {
    if (!path || !fileSources) {
      setData(null)
      setError(path && !fileSources ? 'Ordner erneut öffnen, um die Datei zu laden.' : null)
      return
    }
    const ext = extensionFromName(path) ?? ''
    if (!isSpreadsheetExtension(ext)) {
      setData(null)
      setError('Keine Tabellendatei.')
      return
    }

    let cancelled = false
    let parseJob: ReturnType<typeof parseSpreadsheetBufferWithTimeout> | null = null
    setLoading(true)
    setError(null)

    const deadline = Date.now() + PREVIEW_LOAD_TIMEOUT_MS

    ;(async () => {
      try {
        const blob = await readBlobFromStore(fileSources, path)
        if (cancelled) return
        if (Date.now() > deadline) throw new Error(PREVIEW_LOAD_TIMEOUT_MESSAGE)
        const buf = await blob.arrayBuffer()
        if (cancelled) return
        if (Date.now() > deadline) throw new Error(PREVIEW_LOAD_TIMEOUT_MESSAGE)
        const remainingMs = Math.max(500, deadline - Date.now())
        parseJob = parseSpreadsheetBufferWithTimeout(buf, remainingMs)
        const preview = await parseJob.promise
        if (cancelled) return
        setData(preview)
      } catch (err) {
        if (cancelled) return
        const message = err instanceof Error ? err.message : 'Tabelle konnte nicht gelesen werden.'
        setError(message)
        setData(null)
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()

    return () => {
      cancelled = true
      parseJob?.cancel()
    }
  }, [path, fileSources, fileStamp, visibilityReload])

  return { data, loading, error }
}

export function useOpenDocumentPreview(path: string | null, fileSources: FileSourceStore | null) {
  const [data, setData] = useState<OpenDocumentPreview | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!path || !fileSources) {
      setData(null)
      setError(path && !fileSources ? 'Ordner erneut öffnen, um die Datei zu laden.' : null)
      return
    }
    const ext = extensionFromName(path) ?? ''
    if (!isOpenDocumentTextExtension(ext)) {
      setData(null)
      setError('Kein unterstütztes OpenDocument-Format.')
      return
    }

    let cancelled = false
    setLoading(true)
    setError(null)

    const timeoutId = window.setTimeout(() => {
      if (cancelled) return
      cancelled = true
      setLoading(false)
      setError(PREVIEW_LOAD_TIMEOUT_MESSAGE)
      setData(null)
    }, PREVIEW_LOAD_TIMEOUT_MS)

    readBlobFromStore(fileSources, path)
      .then(async (blob) => {
        if (cancelled) return
        setData(await parseOpenDocumentBlob(blob, ext))
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'OpenDocument konnte nicht gelesen werden.')
          setData(null)
        }
      })
      .finally(() => {
        clearTimeout(timeoutId)
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
      clearTimeout(timeoutId)
    }
  }, [path, fileSources])

  return { data, loading, error }
}
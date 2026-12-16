import { useCallback, useEffect, useRef, useState } from 'react'
import type { FileSourceStore } from '../lib/file-sources'
import { readTextFromStore } from '../lib/file-sources'
import { isE2BoardSnapshotText } from '../lib/e2/e2-board-paths'
import { shouldReloadPreviewFile } from '../lib/preview-file-reload'
import { PREVIEW_LOAD_TIMEOUT_MS, PREVIEW_LOAD_TIMEOUT_MESSAGE } from '../lib/preview-load-timeout'

const OFFLINE_READ_MESSAGE = 'Ordner erneut öffnen, um die E2-Datei zu laden.'

export function useE2File(e2Path: string | null, fileSources: FileSourceStore | null) {
  const [json, setJson] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fileSourcesRef = useRef(fileSources)
  fileSourcesRef.current = fileSources
  const pathRef = useRef(e2Path)
  pathRef.current = e2Path
  const loadedPathRef = useRef<string | null>(null)
  const hadFileSourcesRef = useRef(false)

  const runLoad = useCallback((path: string, force: boolean) => {
    const fs = fileSourcesRef.current
    if (!fs) return () => {}

    if (
      !force &&
      !shouldReloadPreviewFile({
        path,
        loadedPath: loadedPathRef.current,
        fileSourcesConnected: true,
        hadFileSources: true,
      })
    ) {
      return () => {}
    }

    let cancelled = false
    setLoading(true)
    setError(null)

    const timeoutId = window.setTimeout(() => {
      if (cancelled || pathRef.current !== path) return
      cancelled = true
      setError(PREVIEW_LOAD_TIMEOUT_MESSAGE)
      setLoading(false)
    }, PREVIEW_LOAD_TIMEOUT_MS)

    void readTextFromStore(fs, path)
      .then((text) => {
        if (cancelled || pathRef.current !== path) return
        if (!isE2BoardSnapshotText(text)) {
          throw new Error('Kein gültiges E2-Board in der Datei.')
        }
        setJson(text)
        loadedPathRef.current = path
        setError(null)
      })
      .catch((err) => {
        if (cancelled || pathRef.current !== path) return
        setJson('')
        setError(err instanceof Error ? err.message : 'E2-Board konnte nicht gelesen werden.')
      })
      .finally(() => {
        clearTimeout(timeoutId)
        if (!cancelled && pathRef.current === path) setLoading(false)
      })

    return () => {
      cancelled = true
      clearTimeout(timeoutId)
    }
  }, [])

  useEffect(() => {
    if (!e2Path) {
      loadedPathRef.current = null
      hadFileSourcesRef.current = false
      setJson('')
      setError(null)
      setLoading(false)
      return
    }

    const hadBefore = hadFileSourcesRef.current
    const fsConnected = Boolean(fileSources)
    hadFileSourcesRef.current = fsConnected

    const fs = fileSourcesRef.current
    if (!fs) {
      if (loadedPathRef.current === e2Path) {
        setError(OFFLINE_READ_MESSAGE)
        setLoading(false)
        return
      }
      setJson('')
      setError(null)
      setLoading(false)
      return
    }

    if (
      !shouldReloadPreviewFile({
        path: e2Path,
        loadedPath: loadedPathRef.current,
        fileSourcesConnected: fsConnected,
        hadFileSources: hadBefore,
      })
    ) {
      setLoading(false)
      setError(null)
      return
    }

    return runLoad(e2Path, false)
  }, [e2Path, fileSources, runLoad])

  const reload = useCallback(async () => {
    const path = pathRef.current
    if (!path || !fileSourcesRef.current) {
      setJson('')
      setError(null)
      loadedPathRef.current = null
      return
    }
    loadedPathRef.current = null
    runLoad(path, true)
  }, [runLoad])

  return { json, setJson, loading, error, reload }
}
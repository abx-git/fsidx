import { useCallback, useEffect, useRef, useState } from 'react'
import type { FileSourceStore } from '../lib/file-sources'
import { readTextFromStore } from '../lib/file-sources'
import { isEt2BoardSnapshotText } from '../lib/et2/et2-board-paths'
import { shouldReloadPreviewFile } from '../lib/preview-file-reload'
import { PREVIEW_LOAD_TIMEOUT_MS, PREVIEW_LOAD_TIMEOUT_MESSAGE } from '../lib/preview-load-timeout'

const OFFLINE_READ_MESSAGE = 'Ordner erneut öffnen, um die ET2-Datei zu laden.'

export function useEt2File(et2Path: string | null, fileSources: FileSourceStore | null) {
  const [json, setJson] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fileSourcesRef = useRef(fileSources)
  fileSourcesRef.current = fileSources
  const pathRef = useRef(et2Path)
  pathRef.current = et2Path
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
        if (!isEt2BoardSnapshotText(text)) {
          throw new Error('Kein gültiges ET2-Board in der Datei.')
        }
        setJson(text)
        loadedPathRef.current = path
        setError(null)
      })
      .catch((err) => {
        if (cancelled || pathRef.current !== path) return
        setJson('')
        setError(err instanceof Error ? err.message : 'ET2-Board konnte nicht gelesen werden.')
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
    if (!et2Path) {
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
      if (loadedPathRef.current === et2Path) {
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
        path: et2Path,
        loadedPath: loadedPathRef.current,
        fileSourcesConnected: fsConnected,
        hadFileSources: hadBefore,
      })
    ) {
      setLoading(false)
      setError(null)
      return
    }

    return runLoad(et2Path, false)
  }, [et2Path, fileSources, runLoad])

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
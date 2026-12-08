import { useCallback, useEffect, useState } from 'react'
import type { FileSourceStore } from '../lib/file-sources'
import { readTrelloFileFromStore } from '../lib/trello/trello-file'
import type { FsidxTrelloFile } from '../types/trello-file'

export function useTrelloFile(trelloPath: string | null, fileSources: FileSourceStore | null) {
  const [doc, setDoc] = useState<FsidxTrelloFile | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    if (!trelloPath || !fileSources) {
      setDoc(null)
      setError(null)
      return
    }
    setLoading(true)
    setError(null)
    try {
      setDoc(await readTrelloFileFromStore(fileSources, trelloPath))
    } catch (err) {
      setDoc(null)
      setError(err instanceof Error ? err.message : 'Trello-Datei konnte nicht gelesen werden')
    } finally {
      setLoading(false)
    }
  }, [trelloPath, fileSources])

  useEffect(() => {
    void reload()
  }, [reload])

  return { doc, loading, error, reload, setDoc }
}
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FileSourceStore } from '../lib/file-sources'
import {
  archiveCard,
  createCard,
  getCardsOnBoard,
  getListsOnBoard,
  moveCardToList,
  TrelloApiError,
  updateCard,
} from '../lib/trello/client'
import { trelloCredentialsReady } from '../lib/trello/auth'
import type { FsidxTrelloFile } from '../types/trello-file'
import type { TrelloCard, TrelloList } from '../types/trello-api'

export function useTrelloBoard(
  doc: FsidxTrelloFile | null,
  fileSources: FileSourceStore | null,
) {
  const [lists, setLists] = useState<TrelloList[]>([])
  const [cards, setCards] = useState<TrelloCard[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [errorStatus, setErrorStatus] = useState<number | null>(null)
  const boardId = doc?.boardId ?? null

  const cardsByListId = useMemo(() => {
    const map = new Map<string, TrelloCard[]>()
    for (const list of lists) map.set(list.id, [])
    for (const card of cards) {
      const bucket = map.get(card.idList)
      if (bucket) bucket.push(card)
      else map.set(card.idList, [card])
    }
    for (const [id, listCards] of map) {
      map.set(
        id,
        [...listCards].sort((a, b) => a.pos - b.pos),
      )
    }
    return map
  }, [lists, cards])

  const refresh = useCallback(async (opts?: { silent?: boolean }) => {
    if (!boardId || !fileSources) {
      setLists([])
      setCards([])
      setError(null)
      setErrorStatus(null)
      return
    }
    if (!trelloCredentialsReady()) {
      setLists([])
      setCards([])
      setError(null)
      setErrorStatus(null)
      return
    }
    if (!opts?.silent) setLoading(true)
    setError(null)
    setErrorStatus(null)
    try {
      const [fetchedLists, fetchedCards] = await Promise.all([
        getListsOnBoard(boardId),
        getCardsOnBoard(boardId),
      ])
      setLists(fetchedLists)
      setCards(fetchedCards)
    } catch (err) {
      const msg =
        err instanceof TrelloApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Trello-Board konnte nicht geladen werden'
      setError(msg)
      setErrorStatus(err instanceof TrelloApiError ? err.status : null)
    } finally {
      if (!opts?.silent) setLoading(false)
    }
  }, [boardId, fileSources])

  useEffect(() => {
    void refresh()
  }, [refresh])

  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'visible') void refresh({ silent: true })
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [refresh])

  const addCard = useCallback(
    async (idList: string, name: string) => {
      const card = await createCard(idList, name, { pos: 'top' })
      await refresh({ silent: true })
      return card
    },
    [refresh],
  )

  const saveCard = useCallback(
    async (cardId: string, patch: Parameters<typeof updateCard>[1]) => {
      await updateCard(cardId, patch)
      await refresh({ silent: true })
    },
    [refresh],
  )

  const moveCard = useCallback(
    async (cardId: string, idList: string) => {
      await moveCardToList(cardId, idList)
      await refresh({ silent: true })
    },
    [refresh],
  )

  const removeCard = useCallback(
    async (cardId: string) => {
      await archiveCard(cardId)
      await refresh({ silent: true })
    },
    [refresh],
  )

  return {
    lists,
    cards,
    cardsByListId,
    loading,
    error,
    errorStatus,
    refresh,
    addCard,
    saveCard,
    moveCard,
    removeCard,
  }
}
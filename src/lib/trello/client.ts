import { getTrelloApiKey, getTrelloToken } from './auth'
import type { TrelloBoard, TrelloCard, TrelloCardUpdatePatch, TrelloLabel, TrelloList } from '../../types/trello-api'

const API_BASE = 'https://api.trello.com/1'

export class TrelloApiError extends Error {
  readonly status: number
  constructor(message: string, status: number) {
    super(message)
    this.name = 'TrelloApiError'
    this.status = status
  }
}

function requireCredentials(): { key: string; token: string } {
  const key = getTrelloApiKey()
  if (!key) {
    throw new TrelloApiError('Trello API-Key fehlt (VITE_TRELLO_API_KEY).', 0)
  }
  const token = getTrelloToken()
  if (!token) {
    throw new TrelloApiError('Trello nicht verbunden — Token fehlt.', 401)
  }
  return { key, token }
}

async function trelloFetch<T>(
  path: string,
  init?: RequestInit & { query?: Record<string, string | undefined> },
): Promise<T> {
  const { key, token } = requireCredentials()
  const url = new URL(`${API_BASE}${path.startsWith('/') ? path : `/${path}`}`)
  url.searchParams.set('key', key)
  url.searchParams.set('token', token)
  if (init?.query) {
    for (const [k, v] of Object.entries(init.query)) {
      if (v !== undefined && v !== '') url.searchParams.set(k, v)
    }
  }
  const { query: _q, ...rest } = init ?? {}
  const res = await fetch(url.toString(), rest)
  if (!res.ok) {
    let detail = res.statusText
    try {
      const body = (await res.json()) as { message?: string }
      if (body?.message) detail = body.message
    } catch {
      /* ignore */
    }
    if (res.status === 401) {
      throw new TrelloApiError('Trello-Token ungültig oder abgelaufen.', 401)
    }
    if (res.status === 429) {
      throw new TrelloApiError('Trello Rate-Limit — bitte kurz warten und erneut versuchen.', 429)
    }
    throw new TrelloApiError(detail || `Trello API ${res.status}`, res.status)
  }
  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}

const CARD_FIELDS = 'id,name,desc,due,idList,url,closed,pos,labels,dateLastActivity'
const LIST_FIELDS = 'id,name,closed,pos'
const BOARD_FIELDS = 'id,name,url,shortLink,closed'

export async function getBoard(boardId: string): Promise<TrelloBoard> {
  return trelloFetch<TrelloBoard>(`/boards/${encodeURIComponent(boardId)}`, {
    query: { fields: BOARD_FIELDS },
  })
}

export async function getBoardByShortLink(shortLink: string): Promise<TrelloBoard> {
  return trelloFetch<TrelloBoard>(`/boards/${encodeURIComponent(shortLink)}`, {
    query: { fields: BOARD_FIELDS },
  })
}

export async function getListsOnBoard(boardId: string): Promise<TrelloList[]> {
  const lists = await trelloFetch<TrelloList[]>(`/boards/${encodeURIComponent(boardId)}/lists`, {
    query: { fields: LIST_FIELDS, filter: 'open' },
  })
  return lists.filter((l) => !l.closed).sort((a, b) => a.pos - b.pos)
}

export async function getCardsOnBoard(boardId: string): Promise<TrelloCard[]> {
  const cards = await trelloFetch<TrelloCard[]>(`/boards/${encodeURIComponent(boardId)}/cards`, {
    query: { fields: CARD_FIELDS, filter: 'visible' },
  })
  return cards.filter((c) => !c.closed)
}

export async function getLabelsOnBoard(boardId: string): Promise<TrelloLabel[]> {
  return trelloFetch<TrelloLabel[]>(`/boards/${encodeURIComponent(boardId)}/labels`, {
    query: { fields: 'id,name,color' },
  })
}

export async function createCard(
  idList: string,
  name: string,
  opts?: { desc?: string; due?: string | null; pos?: 'top' | 'bottom' },
): Promise<TrelloCard> {
  const query: Record<string, string> = { name, idList }
  if (opts?.desc) query.desc = opts.desc
  if (opts?.due) query.due = opts.due
  if (opts?.pos) query.pos = opts.pos
  return trelloFetch<TrelloCard>('/cards', {
    method: 'POST',
    query: { ...query, fields: CARD_FIELDS },
  })
}

export async function updateCard(cardId: string, patch: TrelloCardUpdatePatch): Promise<TrelloCard> {
  const query: Record<string, string> = { fields: CARD_FIELDS }
  if (patch.name !== undefined) query.name = patch.name
  if (patch.desc !== undefined) query.desc = patch.desc
  if (patch.idList !== undefined) query.idList = patch.idList
  if (patch.closed !== undefined) query.closed = String(patch.closed)
  if (patch.pos !== undefined) query.pos = String(patch.pos)
  if (patch.due === null) query.due = 'null'
  else if (patch.due !== undefined) query.due = patch.due

  return trelloFetch<TrelloCard>(`/cards/${encodeURIComponent(cardId)}`, {
    method: 'PUT',
    query,
  })
}

export async function archiveCard(cardId: string): Promise<TrelloCard> {
  return updateCard(cardId, { closed: true })
}

export async function moveCardToList(cardId: string, idList: string, pos?: number): Promise<TrelloCard> {
  return updateCard(cardId, { idList, ...(pos !== undefined ? { pos } : {}) })
}
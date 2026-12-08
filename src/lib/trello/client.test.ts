import { afterEach, describe, expect, it, vi } from 'vitest'
import * as auth from './auth'
import { setTrelloToken, clearTrelloToken } from './auth'
import { getBoard, updateCard } from './client'

describe('trello client', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    clearTrelloToken()
  })

  it('getBoard calls API with key and token', async () => {
    vi.spyOn(auth, 'getTrelloApiKey').mockReturnValue('test-key')
    setTrelloToken('test-token')
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        id: 'b1',
        name: 'Board',
        url: 'https://trello.com/b/x',
      }),
    })
    vi.stubGlobal('fetch', fetchMock)

    const board = await getBoard('b1')
    expect(board.id).toBe('b1')
    const calledUrl = fetchMock.mock.calls[0][0] as string
    expect(calledUrl).toContain('key=test-key')
    expect(calledUrl).toContain('token=test-token')
    expect(calledUrl).toContain('/boards/b1')
  })

  it('updateCard sends PUT', async () => {
    vi.spyOn(auth, 'getTrelloApiKey').mockReturnValue('k')
    setTrelloToken('t')
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        id: 'c1',
        name: 'Updated',
        desc: '',
        due: null,
        idList: 'l1',
        url: 'https://trello.com/c/x',
        closed: false,
        pos: 1,
        labels: [],
      }),
    })
    vi.stubGlobal('fetch', fetchMock)

    await updateCard('c1', { name: 'Updated' })
    expect(fetchMock.mock.calls[0][1]?.method).toBe('PUT')
  })
})
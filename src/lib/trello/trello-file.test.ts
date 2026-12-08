import { describe, expect, it } from 'vitest'
import { emptyTrelloFile, parseTrelloBoardUrl, parseTrelloFile, serializeTrelloFile } from './trello-file'

describe('trello-file', () => {
  it('parses board URLs', () => {
    const { shortLink, boardUrl } = parseTrelloBoardUrl('https://trello.com/b/Ab12CdEf/my-board')
    expect(shortLink).toBe('Ab12CdEf')
    expect(boardUrl).toBe('https://trello.com/b/Ab12CdEf')
  })

  it('serializes and parses trello files', () => {
    const doc = {
      ...emptyTrelloFile('Sprint'),
      boardId: 'bid',
      boardUrl: 'https://trello.com/b/x',
      shortLink: 'x',
      ui: { compactLists: true },
    }
    const parsed = parseTrelloFile(serializeTrelloFile(doc))
    expect(parsed.boardId).toBe('bid')
    expect(parsed.ui?.compactLists).toBe(true)
  })
})
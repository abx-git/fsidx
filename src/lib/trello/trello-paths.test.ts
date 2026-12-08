import { describe, expect, it } from 'vitest'
import {
  isTrelloJsonPath,
  makeTrelloCardRef,
  parseTrelloCardRef,
  pickNewTrelloPath,
} from './trello-paths'

describe('trello-paths', () => {
  it('detects .trello.json paths', () => {
    expect(isTrelloJsonPath('boards/Sprint.trello.json')).toBe(true)
    expect(isTrelloJsonPath('x.json')).toBe(false)
  })

  it('picks unused paths', () => {
    expect(pickNewTrelloPath('a', ['a/Trello.trello.json'])).toBe('a/Trello-2.trello.json')
  })

  it('round-trips card refs', () => {
    const ref = makeTrelloCardRef('p/Board.trello.json', 'card1')
    expect(parseTrelloCardRef(ref)).toEqual({
      trelloPath: 'p/Board.trello.json',
      cardId: 'card1',
    })
  })
})
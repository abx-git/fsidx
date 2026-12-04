import { describe, expect, it } from 'vitest'
import { isEt2BoardSnapshotText, isEt2JsonPath, pickNewEt2Path } from './et2-board-paths'
import { newEt2BoardJson } from './et2-board-template'

describe('et2-board-paths', () => {
  it('erkennt .et2.json case-insensitiv', () => {
    expect(isEt2JsonPath('foo/bar.ET2.JSON')).toBe(true)
    expect(isEt2JsonPath('other.json')).toBe(false)
    expect(isEt2JsonPath('exports/et2-board.json')).toBe(true)
  })

  it('validiert Board-JSON', () => {
    expect(isEt2BoardSnapshotText(newEt2BoardJson())).toBe(true)
  })

  it('vergibt freie Board-Dateinamen', () => {
    expect(pickNewEt2Path('docs', ['docs/Board.et2.json'])).toBe('docs/Board-2.et2.json')
  })
})
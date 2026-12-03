import { describe, expect, it } from 'vitest'
import { e2EditorWindowName, rBaseOpenWindowName } from './named-window'

describe('named-window', () => {
  it('vergibt stabile Fensternamen pro E2-Pfad', () => {
    expect(e2EditorWindowName('a/Board.e2.json')).toBe('fsidx-e2-edit:a_Board.e2.json')
    expect(e2EditorWindowName('a/Board.e2.json')).toBe(e2EditorWindowName('a/Board.e2.json'))
  })

  it('vergibt stabile Fensternamen pro R-Base-Hilfsseite', () => {
    expect(rBaseOpenWindowName('ds/meta.json')).toBe('fsidx-rbase-open:ds_meta.json')
  })
})
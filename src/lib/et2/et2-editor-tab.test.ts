import { describe, expect, it } from 'vitest'
import { normalizeEt2EditorPathParam } from './et2-editor-tab'

describe('et2-editor-tab', () => {
  it('akzeptiert nur .et2.json Pfade', () => {
    expect(normalizeEt2EditorPathParam('team/Board.et2.json')).toBe('team/Board.et2.json')
    expect(normalizeEt2EditorPathParam('../x.et2.json')).toBeNull()
    expect(normalizeEt2EditorPathParam('x.e2.json')).toBeNull()
  })
})
import { describe, expect, it } from 'vitest'
import { isRBaseEmbedDisabledForRoot, toggleRBaseEmbedDisabled } from './rbase-embed-prefs'

describe('rbase-embed-prefs', () => {
  it('toggle disabled roots', () => {
    const a = toggleRBaseEmbedDisabled([], 'data/proj', true)
    expect(a).toEqual(['data/proj'])
    expect(isRBaseEmbedDisabledForRoot('data/proj', a)).toBe(true)
    const b = toggleRBaseEmbedDisabled(a, 'data/proj', false)
    expect(b).toEqual([])
  })
})
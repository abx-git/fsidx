import { describe, expect, it } from 'vitest'
import { scopePathForTreeSelection } from './tree-selection-scope'

describe('scopePathForTreeSelection', () => {
  it('uses parent folder for files', () => {
    expect(
      scopePathForTreeSelection({ kind: 'file', path: 'docs/readme.md' }),
    ).toBe('docs')
  })

  it('uses empty scope for root-level files', () => {
    expect(scopePathForTreeSelection({ kind: 'file', path: 'readme.md' })).toBe('')
  })

  it('keeps directory path', () => {
    expect(scopePathForTreeSelection({ kind: 'directory', path: 'docs' })).toBe('docs')
  })
})
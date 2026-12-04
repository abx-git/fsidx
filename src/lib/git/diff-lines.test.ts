import { describe, expect, it } from 'vitest'
import { diffLineArrays, splitLines } from './diff-lines'

describe('diffLineArrays', () => {
  it('marks added and removed lines', () => {
    const rows = diffLineArrays(['a', 'b'], ['a', 'c'])
    expect(rows.some((r) => r.kind === 'remove' && r.left === 'b')).toBe(true)
    expect(rows.some((r) => r.kind === 'add' && r.right === 'c')).toBe(true)
    expect(rows.filter((r) => r.kind === 'same')).toHaveLength(1)
  })
})

describe('splitLines', () => {
  it('normalizes newlines', () => {
    expect(splitLines('a\r\nb')).toEqual(['a', 'b'])
  })
})
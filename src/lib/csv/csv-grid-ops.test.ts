import { describe, expect, it } from 'vitest'
import {
  csvTextForGridSelection,
  deleteColsFromGrid,
  deleteRowsFromGrid,
  findCellMatches,
  sliceGrid,
} from './csv-grid-ops'

describe('csv-grid-ops', () => {
  const grid = [
    ['a', 'b'],
    ['1', '2'],
    ['x', 'y'],
  ]

  it('slices rows and columns', () => {
    expect(sliceGrid(grid, [0, 2], [1])).toEqual([['b'], ['y']])
  })

  it('serializes column selection', () => {
    const text = csvTextForGridSelection(grid, new Set(), new Set([0]), {
      delimiter: ',',
      quote: '"',
    })
    expect(text).toBe('a\n1\nx')
  })

  it('finds matches case-insensitively', () => {
    const m = findCellMatches(grid, 'X')
    expect(m).toEqual([{ row: 2, col: 0 }])
  })

  it('deletes rows and columns', () => {
    expect(deleteRowsFromGrid(grid, [1])).toEqual([
      ['a', 'b'],
      ['x', 'y'],
    ])
    expect(deleteColsFromGrid(grid, [0])).toEqual([
      ['b'],
      ['2'],
      ['y'],
    ])
  })
})
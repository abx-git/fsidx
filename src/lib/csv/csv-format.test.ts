import { describe, expect, it } from 'vitest'
import {
  csvTextFromGrid,
  gridFromCsvText,
  guessCsvDelimiter,
  parseCsv,
  serializeCsv,
} from './csv-format'

describe('csv-format', () => {
  it('serialisiert und parst einfache Felder', () => {
    const text = 'a,b,c\n1,2,3'
    const rows = parseCsv(text)
    expect(rows).toEqual([
      ['a', 'b', 'c'],
      ['1', '2', '3'],
    ])
    expect(serializeCsv(rows)).toBe(text)
  })

  it('behandelt Anführungszeichen und Zeilenumbrüche in Feldern', () => {
    const text = 'name,note\n"O""Brien","line1\nline2"'
    const rows = parseCsv(text)
    expect(rows[1]).toEqual(['O"Brien', 'line1\nline2'])
    expect(serializeCsv(rows)).toBe(text)
  })

  it('nutzt Semikolon bei guessCsvDelimiter', () => {
    expect(guessCsvDelimiter('a;b;c')).toBe(';')
    expect(guessCsvDelimiter('a,b,c')).toBe(',')
  })

  it('roundtrip über grid helpers', () => {
    const grid = [
      ['x', 'y'],
      ['', 'z'],
    ]
    const text = csvTextFromGrid(grid, { delimiter: ';', quote: '"' })
    expect(gridFromCsvText(text, { delimiter: ';', quote: '"' })).toEqual([
      ['x', 'y'],
      ['', 'z'],
    ])
  })
})
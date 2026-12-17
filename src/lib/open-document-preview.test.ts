import * as XLSX from 'xlsx'
import { describe, expect, it } from 'vitest'
import {
  SPREADSHEET_PREVIEW_MAX_ROWS,
  isOpenDocumentTextExtension,
  isSpreadsheetExtension,
  parseSpreadsheetBuffer,
} from './open-document-preview'

describe('open-document-preview', () => {
  it('erkennt Tabellen- und Text-Endungen', () => {
    expect(isSpreadsheetExtension('ods')).toBe(true)
    expect(isSpreadsheetExtension('xlsx')).toBe(true)
    expect(isOpenDocumentTextExtension('odt')).toBe(true)
    expect(isOpenDocumentTextExtension('odp')).toBe(true)
    expect(isSpreadsheetExtension('odt')).toBe(false)
  })

  it('liest .xls und .xlsx in der Vorschau', () => {
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['x', 'y'], [1, 2]]), 'A')
    for (const bookType of ['xls', 'xlsx'] as const) {
      const buf = XLSX.write(wb, { type: 'array', bookType }) as ArrayBuffer
      const preview = parseSpreadsheetBuffer(buf)
      expect(preview.sheetNames).toEqual(['A'])
      expect(preview.sheets.A).toEqual([
        ['x', 'y'],
        ['1', '2'],
      ])
    }
  })

  it('begrenzt große Blätter für die Vorschau', () => {
    const rows = Array.from({ length: SPREADSHEET_PREVIEW_MAX_ROWS + 10 }, (_, i) => [String(i)])
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), 'big')
    const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer
    const preview = parseSpreadsheetBuffer(buf)
    expect(preview.truncated).toBe(true)
    expect(preview.sheets.big).toHaveLength(SPREADSHEET_PREVIEW_MAX_ROWS)
  })
})
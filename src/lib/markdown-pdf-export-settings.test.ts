import { describe, expect, it } from 'vitest'
import {
  DEFAULT_MARKDOWN_PDF_EXPORT_SETTINGS,
  pdfContentWidthPx,
  pdfMarginArray,
} from './markdown-pdf-export-settings'

describe('markdown-pdf-export-settings', () => {
  it('pdfContentWidthPx subtracts horizontal margins from A4', () => {
    const w = pdfContentWidthPx(DEFAULT_MARKDOWN_PDF_EXPORT_SETTINGS)
    expect(w).toBeGreaterThan(600)
    expect(w).toBeLessThan(800)
  })

  it('pdfMarginArray is top left bottom right for html2pdf', () => {
    expect(pdfMarginArray(DEFAULT_MARKDOWN_PDF_EXPORT_SETTINGS)).toEqual([10, 10, 12, 10])
  })
})
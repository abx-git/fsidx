import { describe, expect, it } from 'vitest'
import {
  DEFAULT_MARKDOWN_PDF_EXPORT_SETTINGS,
  pdfContentWidthPx,
  pdfMarginArray,
  pdfPageInnerHeightPx,
} from './markdown-pdf-export-settings'

describe('markdown-pdf-export-settings', () => {
  it('pdfContentWidthPx subtracts horizontal margins from A4', () => {
    const w = pdfContentWidthPx(DEFAULT_MARKDOWN_PDF_EXPORT_SETTINGS)
    expect(w).toBeGreaterThan(600)
    expect(w).toBeLessThan(800)
  })

  it('pdfPageInnerHeightPx follows A4 margins', () => {
    const h = pdfPageInnerHeightPx(DEFAULT_MARKDOWN_PDF_EXPORT_SETTINGS)
    expect(h).toBeGreaterThan(900)
    expect(h).toBeLessThan(1150)
  })

  it('pdfMarginArray is top left bottom right for html2pdf', () => {
    expect(pdfMarginArray(DEFAULT_MARKDOWN_PDF_EXPORT_SETTINGS)).toEqual([10, 10, 12, 10])
  })
})
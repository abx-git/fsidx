export type MarkdownPdfExportSettings = {
  /** Basis-Schriftgröße des Fließtexts (pt) */
  fontSizePt: number
  marginTopMm: number
  marginRightMm: number
  marginBottomMm: number
  marginLeftMm: number
}

/** Entspricht ca. text-[15px] in der Vorschau */
export const DEFAULT_MARKDOWN_PDF_EXPORT_SETTINGS: MarkdownPdfExportSettings = {
  fontSizePt: 11.25,
  marginTopMm: 10,
  marginRightMm: 10,
  marginBottomMm: 12,
  marginLeftMm: 10,
}

const MM_PER_IN = 25.4
const CSS_PX_PER_IN = 96

export function mmToPx(mm: number): number {
  return (mm / MM_PER_IN) * CSS_PX_PER_IN
}

export function ptToPx(pt: number): number {
  return (pt / 72) * CSS_PX_PER_IN
}

/** Nutzbare Inhaltsbreite auf A4 (Hochformat) in CSS-Pixel. */
export function pdfContentWidthPx(settings: MarkdownPdfExportSettings): number {
  const pageWidthMm = 210
  const innerMm = pageWidthMm - settings.marginLeftMm - settings.marginRightMm
  return Math.max(120, mmToPx(innerMm))
}

export function pdfMarginArray(settings: MarkdownPdfExportSettings): [number, number, number, number] {
  return [
    settings.marginTopMm,
    settings.marginLeftMm,
    settings.marginBottomMm,
    settings.marginRightMm,
  ]
}

/** Nutzbare Seitenhöhe auf A4 (Hochformat) in CSS-Pixel — entspricht html2pdf inner height. */
export function pdfPageInnerHeightPx(settings: MarkdownPdfExportSettings): number {
  const pageHeightMm = 297
  const innerMm = pageHeightMm - settings.marginTopMm - settings.marginBottomMm
  return Math.max(80, mmToPx(innerMm))
}
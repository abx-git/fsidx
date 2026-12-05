export type PresentationHorizontalAlign = 'left' | 'center' | 'right'
export type PresentationVerticalAlign = 'top' | 'center' | 'bottom'

export type PresentationLayoutSettings = {
  fontSizePx: number
  horizontalAlign: PresentationHorizontalAlign
  verticalAlign: PresentationVerticalAlign
}

export const PRESENTATION_FONT_SIZE_MIN = 12
export const PRESENTATION_FONT_SIZE_MAX = 32
export const PRESENTATION_FONT_SIZE_DEFAULT = 17

export const DEFAULT_PRESENTATION_LAYOUT: PresentationLayoutSettings = {
  fontSizePx: PRESENTATION_FONT_SIZE_DEFAULT,
  horizontalAlign: 'left',
  verticalAlign: 'top',
}

export const PRESENTATION_LAYOUT_STORAGE_KEY = 'fsidx.presentationLayout'

const H_ALIGN = new Set<PresentationHorizontalAlign>(['left', 'center', 'right'])
const V_ALIGN = new Set<PresentationVerticalAlign>(['top', 'center', 'bottom'])

export function clampPresentationFontSize(px: number): number {
  if (!Number.isFinite(px)) return PRESENTATION_FONT_SIZE_DEFAULT
  return Math.min(PRESENTATION_FONT_SIZE_MAX, Math.max(PRESENTATION_FONT_SIZE_MIN, Math.round(px)))
}

export function parsePresentationLayout(raw: string | null): PresentationLayoutSettings {
  if (!raw) return { ...DEFAULT_PRESENTATION_LAYOUT }
  try {
    const o = JSON.parse(raw) as Record<string, unknown>
    const fontSizePx = clampPresentationFontSize(Number(o.fontSizePx))
    const horizontalAlign = H_ALIGN.has(o.horizontalAlign as PresentationHorizontalAlign)
      ? (o.horizontalAlign as PresentationHorizontalAlign)
      : DEFAULT_PRESENTATION_LAYOUT.horizontalAlign
    const verticalAlign = V_ALIGN.has(o.verticalAlign as PresentationVerticalAlign)
      ? (o.verticalAlign as PresentationVerticalAlign)
      : DEFAULT_PRESENTATION_LAYOUT.verticalAlign
    return { fontSizePx, horizontalAlign, verticalAlign }
  } catch {
    return { ...DEFAULT_PRESENTATION_LAYOUT }
  }
}

export function loadPresentationLayout(): PresentationLayoutSettings {
  if (typeof localStorage === 'undefined') return { ...DEFAULT_PRESENTATION_LAYOUT }
  return parsePresentationLayout(localStorage.getItem(PRESENTATION_LAYOUT_STORAGE_KEY))
}

export function savePresentationLayout(settings: PresentationLayoutSettings): void {
  if (typeof localStorage === 'undefined') return
  localStorage.setItem(PRESENTATION_LAYOUT_STORAGE_KEY, JSON.stringify(settings))
}

export function presentationSlideVerticalClass(vertical: PresentationVerticalAlign): string | undefined {
  if (vertical === 'center') return 'md-presentation-slide--valign-center'
  if (vertical === 'bottom') return 'md-presentation-slide--valign-bottom'
  return undefined
}
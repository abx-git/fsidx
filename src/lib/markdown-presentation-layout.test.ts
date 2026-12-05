import { describe, expect, it } from 'vitest'
import {
  clampPresentationFontSize,
  DEFAULT_PRESENTATION_LAYOUT,
  parsePresentationLayout,
} from './markdown-presentation-layout'

describe('markdown-presentation-layout', () => {
  it('clampPresentationFontSize', () => {
    expect(clampPresentationFontSize(10)).toBe(12)
    expect(clampPresentationFontSize(17)).toBe(17)
    expect(clampPresentationFontSize(40)).toBe(32)
    expect(clampPresentationFontSize(Number.NaN)).toBe(17)
  })

  it('parsePresentationLayout mit Defaults bei Ungültigem', () => {
    expect(parsePresentationLayout(null)).toEqual(DEFAULT_PRESENTATION_LAYOUT)
    expect(parsePresentationLayout('{')).toEqual(DEFAULT_PRESENTATION_LAYOUT)
    expect(parsePresentationLayout(JSON.stringify({ fontSizePx: 20, horizontalAlign: 'center' }))).toEqual({
      fontSizePx: 20,
      horizontalAlign: 'center',
      verticalAlign: 'top',
    })
    expect(
      parsePresentationLayout(JSON.stringify({ fontSizePx: 99, verticalAlign: 'bottom', horizontalAlign: 'nope' })),
    ).toEqual({
      fontSizePx: 32,
      horizontalAlign: 'left',
      verticalAlign: 'bottom',
    })
  })
})
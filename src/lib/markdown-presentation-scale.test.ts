import { describe, expect, it } from 'vitest'
import {
  computePresentationFitScale,
  computePresentationWidthScale,
} from './markdown-presentation-scale'

describe('computePresentationFitScale', () => {
  it('returns 1 when content fits with room to spare at 1:1 check uses min ratio', () => {
    expect(computePresentationFitScale(1000, 800, 400, 300, 0)).toBe(2.5)
  })

  it('shrinks when content is too large', () => {
    expect(computePresentationFitScale(1000, 800, 2000, 1000, 0)).toBe(0.5)
  })

  it('respects padding', () => {
    expect(computePresentationFitScale(100, 100, 80, 80, 20)).toBe(0.75)
  })
})

describe('computePresentationWidthScale', () => {
  it('ignores height and uses full width', () => {
    expect(computePresentationWidthScale(1000, 500, 0)).toBe(2)
    expect(computePresentationWidthScale(1000, 500, 50)).toBe(1.8)
  })
})
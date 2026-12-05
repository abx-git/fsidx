import { describe, expect, it } from 'vitest'
import { computePresentationFitScale } from './markdown-presentation-scale'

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
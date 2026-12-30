import { describe, expect, it } from 'vitest'
import { parseBasemapPromptInput } from './fsmap-basemap-options'

describe('fsmap-basemap-options', () => {
  it('parses prompt keys and ids', () => {
    expect(parseBasemapPromptInput('1')).toBe('osm')
    expect(parseBasemapPromptInput('cartoLight')).toBe('cartoLight')
    expect(parseBasemapPromptInput('')).toBe(null)
    expect(parseBasemapPromptInput(null)).toBe(null)
  })
})
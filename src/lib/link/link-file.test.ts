import { describe, expect, it } from 'vitest'
import {
  normalizeLinkUrl,
  parseLinkFile,
  resolveLinkOpenIn,
  serializeLinkFile,
  emptyLinkFile,
} from './link-file'

describe('normalizeLinkUrl', () => {
  it('adds https and rejects non-http', () => {
    expect(normalizeLinkUrl('example.com')).toBe('https://example.com/')
    expect(() => normalizeLinkUrl('javascript:alert(1)')).toThrow()
  })
})

describe('parseLinkFile', () => {
  it('round-trips', () => {
    const doc = emptyLinkFile('Docs', 'https://cursor.com/docs')
    const text = serializeLinkFile(doc)
    const again = parseLinkFile(text)
    expect(again.url).toBe('https://cursor.com/docs')
    expect(again.title).toBe('Docs')
    expect(resolveLinkOpenIn(again)).toBe('iframe')
  })

  it('supports openIn tab', () => {
    const text = JSON.stringify({
      format: 'fsidx-link-v1',
      version: 1,
      title: 'Ext',
      url: 'https://example.com',
      openIn: 'tab',
    })
    const doc = parseLinkFile(text)
    expect(resolveLinkOpenIn(doc)).toBe('tab')
    expect(serializeLinkFile(doc)).toContain('"openIn": "tab"')
  })
})
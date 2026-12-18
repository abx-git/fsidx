import { describe, expect, it } from 'vitest'
import { parseLinkInput, suggestLinkOpenIn } from './parse-link-input'

describe('suggestLinkOpenIn', () => {
  it('prefers tab for Miro', () => {
    expect(suggestLinkOpenIn('https://miro.com/app/board/uXjV')).toBe('tab')
  })

  it('defaults to iframe for generic sites', () => {
    expect(suggestLinkOpenIn('https://example.com/')).toBe('iframe')
  })
})

describe('parseLinkInput', () => {
  it('parses bare URL', () => {
    const p = parseLinkInput('https://example.com/docs/page')
    expect(p?.url).toBe('https://example.com/docs/page')
    expect(p?.title).toBeTruthy()
  })

  it('parses markdown link', () => {
    const p = parseLinkInput('[Cursor Docs](https://cursor.com/docs)')
    expect(p?.title).toBe('Cursor Docs')
    expect(p?.url).toBe('https://cursor.com/docs')
  })

  it('parses title pipe url', () => {
    const p = parseLinkInput('Sprint Board | https://miro.com/app/board/abc')
    expect(p?.title).toBe('Sprint Board')
    expect(p?.openIn).toBe('tab')
  })

  it('parses multiline title and url', () => {
    const p = parseLinkInput('Team Wiki\nhttps://notion.so/page-1\nZugang nur intern')
    expect(p?.title).toBe('Team Wiki')
    expect(p?.url).toContain('notion.so')
    expect(p?.note).toContain('intern')
  })

  it('adds https to bare host', () => {
    const p = parseLinkInput('Docs https://cursor.com/docs')
    expect(p?.url).toBe('https://cursor.com/docs')
    expect(p?.title).toBe('Docs')
  })
})
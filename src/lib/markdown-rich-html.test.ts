import { describe, expect, it } from 'vitest'
import { editableHtmlToMarkdown, markdownToEditableHtml } from './markdown-rich-html'

describe('markdown rich html roundtrip', () => {
  it('converts empty markdown', () => {
    expect(markdownToEditableHtml('')).toContain('<p>')
    expect(editableHtmlToMarkdown('<p><br></p>')).toBe('')
  })

  it('roundtrips paragraph and emphasis', () => {
    const md = 'Hello **world** and *you*.'
    const html = markdownToEditableHtml(md)
    const back = editableHtmlToMarkdown(html)
    expect(back).toContain('**world**')
    expect(back).toMatch(/_you_| \*you\*/)
    expect(back).toContain('Hello')
  })

  it('roundtrips heading and list', () => {
    const md = '# Title\n\n- one\n- two'
    const back = editableHtmlToMarkdown(markdownToEditableHtml(md))
    expect(back).toMatch(/^#\s+Title/m)
    expect(back).toMatch(/- {1,3}one/)
    expect(back).toMatch(/- {1,3}two/)
  })

  it('roundtrips image with stored markdown ref', () => {
    const html =
      '<p><img src="blob:http://localhost/abc" data-fsidx-src="bild.png" alt="Shot" /></p>'
    expect(editableHtmlToMarkdown(html)).toBe('![Shot](bild.png)')
  })
})
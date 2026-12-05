import { describe, expect, it } from 'vitest'
import { defaultViewerForFile, viewerOptionsForFile } from './file-viewers'

describe('file-viewers html', () => {
  it('defaults to html viewer for .html', () => {
    expect(defaultViewerForFile('docs/page.html')).toBe('html')
    expect(defaultViewerForFile('legacy.htm')).toBe('html')
  })

  it('offers html and text and binary', () => {
    const kinds = viewerOptionsForFile('a.html').map((o) => o.kind)
    expect(kinds).toContain('html')
    expect(kinds).toContain('text')
    expect(kinds).toContain('binary')
  })
})
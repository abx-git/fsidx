import { describe, expect, it } from 'vitest'
import { loadFsidxPlugins } from '../plugins/load'
import { defaultViewerForFile, viewerOptionsForFile } from './file-viewers'

loadFsidxPlugins()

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

describe('file-viewers plugins', () => {
  it('defaults to spickzettel viewer for .spickzettel.json', () => {
    expect(defaultViewerForFile('notes/Git.spickzettel.json')).toBe('spickzettel')
  })
})
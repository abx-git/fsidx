import { describe, expect, it } from 'vitest'
import { richMarkdownEditorReady } from './markdown-editor-mount'

describe('richMarkdownEditorReady', () => {
  it('is false while loading or before contentPath matches filePath', () => {
    expect(richMarkdownEditorReady('a.md', null, true)).toBe(false)
    expect(richMarkdownEditorReady('a.md', null, false)).toBe(false)
    expect(richMarkdownEditorReady('a.md', 'b.md', false)).toBe(false)
    expect(richMarkdownEditorReady('a.md', 'a.md', true)).toBe(false)
  })

  it('is true when load finished for the open file', () => {
    expect(richMarkdownEditorReady('notes/readme.md', 'notes/readme.md', false)).toBe(
      true,
    )
  })
})